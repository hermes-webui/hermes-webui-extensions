"""Browser regressions on pinned Core, with synthetic data and blocked responses."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit
import unittest
from contextlib import contextmanager
from playwright.sync_api import sync_playwright, expect

GALLERY = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(GALLERY/'tests/compatibility'))
from browser_smoke import (_find_free_port, _sanitized_environment, _terminate,
                           _wait_for_health, EXPECTED_CORE_BASELINE_REQUESTS)

ENTRY = BROWSER = URL = CORE = None
REVIEW_PIN = 'c9ee242ccbd9c9cec467e7f243a940f636f4dff3'
GALLERY_PIN = 'b1c2bea92ee8369797d051a0e0789968bd351343'
READ_ONLY_CASES = ('test_agents_state','test_agents_lineage','test_root_alias','test_timeout_initial','test_timeout_refresh','test_timeout_retired','test_late_body_after_abort','test_highlighter_parity')
PANEL = '#ct-panel'
LAUNCH = '#ct-launch'
SID = 'tower-fixture'
CORE_SANDBOX = "Failed to read the 'serviceWorker' property from 'Navigator': Service worker is disabled because the context is sandboxed and lacks the 'allow-same-origin' flag."

@contextmanager
def server(entry):
    with tempfile.TemporaryDirectory(prefix='web-', dir=Path.cwd()) as raw:
        tmp = Path(raw)
        ext = tmp/'extensions'
        shutil.copytree(entry, ext/'control-tower')
        data = json.loads((entry/'manifest.json').read_text())
        for row in data['extensions']:
            for key in ('scripts','stylesheets'):
                row[key] = ['control-tower/'+p for p in row.get(key, [])]
        (ext/'fixture.json').write_text(json.dumps(data))
        state = tmp/'state'
        stub = state/'agent-stub'
        stub.mkdir(parents=True)
        (stub/'run_agent.py').write_text('"""No agent or tools available."""\n')
        port = _find_free_port()
        env = _sanitized_environment(state_root=state, agent_stub=stub, extension_root=ext,
                                     manifest_relative='fixture.json', port=port)
        env.update(TMPDIR=str(tmp), PYTHONDONTWRITEBYTECODE='1')
        base = f'http://127.0.0.1:{port}'
        log = (tmp/'server.log').open('w')
        proc = subprocess.Popen([sys.executable, '-IB', str(Path(__file__).with_name('control-tower-fenced-core.py')), str(CORE)],
                                cwd=CORE, env=env, stdout=log, stderr=subprocess.STDOUT,
                                start_new_session=True)
        try:
            if not _wait_for_health(base, proc, 20):
                raise RuntimeError((tmp/'server.log').read_text())
            yield base
        finally:
            _terminate(proc, log)
            text = (tmp/'server.log').read_text()
            if 'REPAIR FENCE REFUSED' in text:
                raise AssertionError(text)

class Review(unittest.TestCase):
    @contextmanager
    def page(self, width=1440, settings=('thoughts','plan','agents','model'), setup=None):
        ctx = BROWSER.new_context(viewport={'width':width,'height':900}, service_workers='block')
        off, errors, writes, posts = [], [], [], []
        def route(r):
            req = r.request
            u = urlsplit(req.url)
            if f'{u.scheme}://{u.netloc}' != URL:
                if req.method != 'GET' or req.url not in EXPECTED_CORE_BASELINE_REQUESTS:
                    off.append(req.url)
                return r.abort()
            if u.path in ('/api/approval/respond','/api/clarify/respond') and req.method == 'POST':
                posts.append((u.path, req.post_data_json))
                return r.fulfill(status=409, json={'error':'Synthetic response; never accepted'})
            if u.path in ('/api/extensions/registry','/api/updates/check'):
                return r.fulfill(json={'entries':[]})
            if req.method != 'GET':
                writes.append((req.method,u.path))
                return r.fulfill(status=409, json={'error':'Fixture does not permit writes'})
            return r.continue_()
        ctx.route('**/*', route)
        ctx.route_web_socket('**/*', lambda ws: (off.append(ws.url),ws.close()))
        p = ctx.new_page()
        p.set_default_timeout(2400)
        p.on('pageerror',lambda e:errors.append(str(e)) if str(e)!=CORE_SANDBOX else None)
        try:
            with p.expect_response('**/api/profile/active'):
                p.goto(URL, wait_until='domcontentloaded')
            p.wait_for_function("()=>S.activeProfileIsDefault===true")
            p.wait_for_function("()=>hermesExt.register('control-tower').settings.supported")
            p.evaluate('''keys=>{
              S.activeProfile='default'; S.activeProfileIsDefault=true;
              S.session={session_id:'tower-fixture',profile:'default',model:'Fixture'};
              S.messages=[{role:'user',content:'Local demo'}]; renderMessages();
              window.fixture=hermesExt.register('control-tower');
              for(const k of keys) fixture.settings.set(k,true);
              document.body.dispatchEvent(new Event('change',{bubbles:true}));
            }''', list(settings))
            p.add_style_tag(content='#emptyState{display:none!important}')
            if setup: p.evaluate(setup)
            expect(p.locator(LAUNCH)).to_be_visible()
            yield p, posts
        finally:
            ctx.close()
            self.assertFalse(off, off)
            self.assertFalse(writes, writes)
            self.assertFalse(errors, errors)

    def show(self,p,kind,id='first'):
        p.evaluate('''([kind,id])=>{
          const sid=S.session.session_id;
          if(kind==='approval') showApprovalForSession(sid,{approval_id:id,command:'Synthetic fixture only'},1);
          else showClarifyForSession(sid,{clarify_id:id,question:'Fixture answer?'});
        }''',[kind,id])
        expect(p.locator('#'+kind+'Card')).to_be_visible()

    def jump(self,p,kind):
        jump=p.locator('.ct-prompt-jump')
        expect(jump).to_contain_text('approval' if kind=='approval' else 'question')
        jump.press('Enter')

    def test_approval_keys(self):
        for width in (1440,390):
            for name,key in [('Once','Enter'),('Once','Space'),('Deny','Enter'),('Deny','Space')]:
                with self.subTest(width=width,name=name,key=key), self.page(width) as (p,posts):
                    p.locator(LAUNCH).click()
                    self.show(p,'approval'); self.jump(p,'approval')
                    p.keyboard.press('Enter'); p.keyboard.press('Space')
                    self.assertFalse(posts)
                    target=p.locator('#approvalBtn'+name)
                    with p.expect_response('**/api/approval/respond') as response:
                        target.press(key)
                    self.assertEqual(response.value.status,409)
                    self.assertEqual([body['choice'] for _,body in posts],[name.lower()])

    def test_clarify_typing(self):
        for width in (1440,390):
            with self.subTest(width=width), self.page(width) as (p,posts):
                p.locator(LAUNCH).click(); self.show(p,'clarify'); self.jump(p,'clarify')
                field=p.locator('#clarifyInput'); field.click()
                field.press_sequentially('alpha beta gamma')
                expect(field).to_have_value('alpha beta gamma')
                self.assertTrue(field.evaluate('''e=>e.dispatchEvent(new KeyboardEvent('keydown',
                    {key:'Enter',isComposing:true,cancelable:true,bubbles:true}))'''))
                self.assertFalse(posts)

    def test_focus_cleanup(self):
        with self.page() as (p,posts):
            p.locator(LAUNCH).click(); self.show(p,'approval'); self.jump(p,'approval')
            h=p.locator('#approvalHeading'); expect(h).to_be_focused()
            p.locator('#approvalBtnDeny').focus()
            self.assertIsNone(h.get_attribute('tabindex'))
            self.jump(p,'approval')
            expect(h).to_be_focused()
            p.locator('.ct-close').evaluate('e=>e.click()')
            self.assertIsNone(h.get_attribute('tabindex'))
            self.show(p,'approval','next')
            with p.expect_response('**/api/approval/respond'):
                p.locator('#approvalBtnDeny').press('Space')
            self.assertEqual(len(posts),1)

    def test_launcher_layout(self):
        for width,height in ((1440,900),(1280,800),(1024,768),(390,844),(320,720)):
            for theme in ('dark','light'):
                with self.subTest(width=width,theme=theme), self.page(width) as (p,posts):
                    p.set_viewport_size({'width':width,'height':height})
                    p.emulate_media(reduced_motion='reduce')
                    p.evaluate("theme=>{_applyTheme(theme); updateSendBtn();}",theme)
                    send=p.locator('#btnSend')
                    p.locator('#msg').fill('Synthetic draft (not sent)')
                    expect(send).to_be_enabled()
                    send.hover()
                    p.wait_for_function("getComputedStyle(document.querySelector('#btnSend'),'::after').opacity==='1'")
                    inspect = """()=>{
                      const launch=document.querySelector('#ct-launch'), box=launch.getBoundingClientRect();
                      const footer=document.querySelector('#mainChat .composer-footer');
                      const send=document.querySelector('#btnSend'), s=send.getBoundingClientRect();
                      const tip=getComputedStyle(send,'::after'), px=v=>parseFloat(v)||0;
                      const w=px(tip.width)+(tip.boxSizing==='border-box'?0:px(tip.paddingLeft)+px(tip.paddingRight)+px(tip.borderLeftWidth)+px(tip.borderRightWidth));
                      const h=px(tip.height)+(tip.boxSizing==='border-box'?0:px(tip.paddingTop)+px(tip.paddingBottom)+px(tip.borderTopWidth)+px(tip.borderBottomWidth));
                      const parts=new DOMMatrixReadOnly(tip.transform);
                      const right=s.left+send.clientLeft+send.clientWidth-px(tip.right)+parts.m41;
                      const top=s.top+send.clientTop+px(tip.top)+parts.m42;
                      const intersects=r=>box.left<r.right && r.left<box.right && box.top<r.bottom && r.top<box.bottom;
                      const collisions=[...footer.querySelectorAll('button, [role=button], .composer-status, .bg-badge')]
                        .filter(n=>n!==launch && n.getClientRects().length && getComputedStyle(n).visibility==='visible' && intersects(n.getBoundingClientRect())).map(n=>n.id||n.className);
                      if (intersects({left:right-w,right,top,bottom:top+h})) collisions.push('Send message tooltip');
                      return {collisions, visible:box.left>=0 && box.top>=0 && box.right<=innerWidth && box.bottom<=innerHeight &&
                        [box.left+2,box.right-2].every(x=>[box.top+2,box.bottom-2].every(y=>launch.contains(document.elementFromPoint(x,y))))};
                    }"""
                    def check():
                        geometry=p.evaluate(inspect)
                        self.assertEqual(geometry['collisions'],[],f'Launcher overlap: {geometry}')
                        self.assertTrue(geometry['visible'],f'Launcher clipped: {geometry}')
                    check()
                    p.mouse.move(0,0)
                    p.locator(LAUNCH).focus(); p.keyboard.press('Tab')
                    send.press('Tab'); p.keyboard.press('Shift+Tab')
                    expect(send).to_be_focused()
                    p.wait_for_function("getComputedStyle(document.querySelector('#btnSend'),'::after').opacity==='1'")
                    check()
                    p.locator(LAUNCH).press('Enter')
                    expect(p.locator(PANEL)).to_be_visible()
                    if width>1100:
                        send.hover()
                        p.wait_for_function("getComputedStyle(document.querySelector('#btnSend'),'::after').opacity==='1'")
                        check()
                    self.assertFalse(posts)

    def test_desktop_escape(self):
        with self.page() as (p,_):
            p.locator(LAUNCH).press('Enter'); expect(p.locator(PANEL)).to_be_visible()
            p.keyboard.press('Escape'); expect(p.locator(PANEL)).to_have_count(0)
            expect(p.locator(LAUNCH)).to_be_focused()

    def sessions(self,p,rows,active='default'):
        p.route('**/api/sessions?exclude_hidden=1',lambda r:r.fulfill(json={'active_profile':active,'sessions':rows}))

    def test_root_alias(self):
        with self.page(setup="S.activeProfile='renamed-root'; S.activeProfileIsDefault=true") as (p,_):
            self.sessions(p,[row('root child',SID),row('foreign child',SID,profile='named')], 'default')
            p.locator(LAUNCH).click()
            expect(p.locator('[aria-label*="root child"]')).to_have_count(1)
            expect(p.locator('[aria-label*="foreign child"]')).to_have_count(0)
        with self.page(setup="S.activeProfile='named'; S.activeProfileIsDefault=false") as (p,_):
            p.locator(LAUNCH).click(); expect(p.locator('.ct-status-text')).to_have_text('Open a chat in the active profile')

    def test_agents_state(self):
        with self.page() as (p,_):
            self.sessions(p,[row('past',SID,end_reason='failed',ended_at=12),row('live',SID,is_streaming=True)])
            p.locator(LAUNCH).click()
            expect(p.locator('[aria-label*="recorded · past"]')).to_have_count(1)
            expect(p.locator('[aria-label*="streaming · live"]')).to_have_count(1)

    def test_agents_lineage(self):
        child=row('child','old-parent',_parent_lineage_root_id='root-parent',_parent_lineage_tip_id=SID,
                  _lineage_root_id='old-child',_lineage_tip_id='child')
        grand=row('grand','old-child',_parent_lineage_tip_id='child')
        with self.page() as (p,_):
            self.sessions(p,[row('foreign',SID,profile='other'),child,grand,grand,
                             row('orphan','no-match'),row(SID,'grand')])
            p.locator(LAUNCH).click()
            for name in ('child','grand'):
                expect(p.locator(f'[aria-label$=" · {name}"]')).to_have_count(1)
            expect(p.locator('.ct-agent:not([disabled])')).to_have_count(2)

    def timeout_fixture(self,p):
        p.evaluate('''()=>{
          window.reads=[]; const native=fetch, timer=setTimeout, now=Date.now; window.shift=0;
          Date.now=()=>now()+shift;
          window.setTimeout=(fn,ms,...args)=>timer(fn,ms===10000 && new Error().stack.includes('/control-tower.js')?650:ms,...args);
          window.fetch=(url,opts)=>url==='/api/sessions?exclude_hidden=1'
            ?new Promise((resolve,reject)=>{ reads.push({resolve,signal:opts.signal});
              opts.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}); })
            :native(url,opts);
          window.deliver=(i,title)=>reads[i].resolve({ok:true,json:async()=>({active_profile:'default',sessions:[
                {session_id:title,parent_session_id:S.session.session_id,source_tag:'subagent',profile:'default',title}]})});
        }''')
        p.locator(LAUNCH).click(); p.wait_for_function('()=>reads.length===1')

    def test_timeout_initial(self):
        with self.page() as (p,_):
            self.timeout_fixture(p); expect(p.locator('.ct-agent-head-summary')).to_have_text('Agent status unavailable.')

    def test_timeout_refresh(self):
        with self.page() as (p,_):
            self.timeout_fixture(p); p.evaluate("deliver(0,'fresh')")
            expect(p.locator('.ct-agent[aria-label$=" · fresh"]')).to_have_count(1)
            p.evaluate('shift+=9000'); p.wait_for_function('()=>reads.length===2')
            expect(p.locator('.ct-agent-head-summary')).to_have_text('Agent status unavailable.')
            expect(p.locator('.ct-agent[aria-label$=" · fresh"]')).to_have_count(0)

    def test_timeout_retired(self):
        with self.page() as (p,_):
            self.timeout_fixture(p)
            p.evaluate("S.session.session_id='successor'; document.body.dispatchEvent(new Event('change',{bubbles:true}))")
            p.wait_for_function('()=>reads.length===2 && reads[0].signal.aborted')
            p.evaluate("deliver(0,'retired'); deliver(1,'new child')")
            expect(p.locator('.ct-agent[aria-label$=" · new child"]')).to_have_count(1)
            expect(p.locator('[aria-label*="retired"]')).to_have_count(0)

    def test_late_body_after_abort(self):
        with self.page() as (p,_):
            p.evaluate('''()=>{
              const native=fetch; window.calls=[]; window.consumed=0;
              window.fetch=(url,opts)=>{
                if(url!=='/api/sessions?exclude_hidden=1') return native(url,opts);
                return Promise.resolve({ok:true,json:()=>new Promise(resolve=>{
                  calls.push({signal:opts.signal, deliver:title=>{
                    const row={session_id:title,parent_session_id:S.session.session_id,
                      title,source_tag:'subagent',profile:'default'};
                    resolve({active_profile:'default',get sessions(){if(title==='late') consumed++;return [row]}});
                  }});
                })});
              };
            }''')
            p.locator(LAUNCH).click()
            p.wait_for_function('()=>calls.length===1')
            p.evaluate("S.session.session_id='successor'; document.body.dispatchEvent(new Event('change',{bubbles:true}))")
            p.wait_for_function('()=>calls.length===2 && calls[0].signal.aborted')
            p.evaluate('''async()=>{calls[1].deliver('current'); await new Promise(requestAnimationFrame);
              calls[0].deliver('late'); await new Promise(requestAnimationFrame);}''')
            expect(p.locator('[aria-label$=" · current"]')).to_have_count(1)
            expect(p.locator('[aria-label$=" · late"]')).to_have_count(0)
            self.assertEqual(p.evaluate('consumed'),0)

    def test_focus_rebuild_and_dispose(self):
        with self.page() as (p,posts):
            p.locator(LAUNCH).click(); self.show(p,'approval')
            p.evaluate("document.querySelector('#approvalHeading').setAttribute('tabindex','3')")
            self.jump(p,'approval'); expect(p.locator('#approvalHeading')).to_be_focused()
            p.evaluate('''()=>{window.previousLabel=document.querySelector('#approvalHeading');
              const replacement=document.createElement('span'); replacement.id='approvalHeading';
              replacement.textContent='Approval'; previousLabel.replaceWith(replacement);}''')
            p.wait_for_function("()=>previousLabel.getAttribute('tabindex')==='3'")
            self.jump(p,'approval'); expect(p.locator('#approvalHeading')).to_be_focused()
            p.route('**/api/extensions/status',lambda r:r.fulfill(json={'extensions':[{'id':'control-tower','effective_enabled':False}]}))
            expect(p.locator(LAUNCH)).to_have_count(0,timeout=6500)
            self.assertIsNone(p.locator('#approvalHeading').get_attribute('tabindex'))
            self.assertFalse(posts)

    def test_missing_passive_label_is_not_replaced_by_card(self):
        with self.page() as (p,posts):
            p.locator(LAUNCH).click(); self.show(p,'approval')
            p.evaluate("document.querySelector('#approvalHeading').id='unknown-label'")
            self.jump(p,'approval')
            expect(p.locator('.ct-prompt-jump')).to_be_focused()
            self.assertIsNone(p.locator('#approvalCard').get_attribute('tabindex'))
            self.assertFalse(posts)

    def attach(self,p):
        p.evaluate('''()=>{
          window.testSources=[];
          window.EventSource=class extends EventTarget {
            constructor(url){super(); this.url=url; this.readyState=1; testSources.push(this);}
            close(){this.readyState=2;}
          };
          window.startFixture=(id='turn')=>{ const sid=S.session.session_id; S.activeStreamId=id;
            S.busy=true; INFLIGHT[sid]={streamId:id}; attachLiveStream(sid,id); };
          window.emit=(kind,data,source=LIVE_STREAMS[S.session.session_id]?.source)=>
            source.dispatchEvent(new MessageEvent(kind,{data:JSON.stringify({...data,session_id:S.session.session_id})}));
          startFixture();
        }''')
        p.wait_for_function('()=>!!LIVE_STREAMS[S.session.session_id]?.source')
        p.locator(LAUNCH).click()
        expect(p.locator(PANEL)).to_be_visible()

    def todo(self,p,label,ts):
        p.evaluate("([content,ts])=>emit('todo_state',{ts,todos:[{content,status:'in_progress'}]})",[label,ts])

    def test_plan_hidden(self):
        with self.page() as (p,_):
            self.attach(p); self.todo(p,'Before hiding',100)
            expect(p.locator('.ct-plan-current')).to_have_text('Before hiding')
            p.evaluate('''()=>{window.testHidden=false;Object.defineProperty(document,'hidden',{get:()=>testHidden});
              window.setHidden=v=>{ testHidden=v;document.dispatchEvent(new Event('visibilitychange')); };setHidden(true);}''')
            self.todo(p,'After hiding',200)
            self.assertEqual(p.evaluate('S.todos[0].content'),'After hiding')
            p.evaluate('setHidden(false)'); expect(p.locator('.ct-plan-current')).to_have_text('After hiding')
            self.todo(p,'Older again',150); expect(p.locator('.ct-plan-current')).to_have_text('After hiding')

    def test_plan_replaced(self):
        with self.page() as (p,_):
            # Boundary fixture: the retired source has only Tower listeners.
            # Native todo delivery is exercised separately in test_plan_hidden.
            p.evaluate('''()=>{const sid=S.session.session_id; S.activeStreamId='turn'; S.busy=true;
              INFLIGHT[sid]={streamId:'turn'}; LIVE_STREAMS[sid]={streamId:'turn',source:new EventTarget()};
              window.emit=(kind,data)=>LIVE_STREAMS[sid].source.dispatchEvent(new MessageEvent(kind,{data:JSON.stringify(data)}));}''')
            p.locator(LAUNCH).click(); self.todo(p,'Before replacement',100)
            expect(p.locator('.ct-plan-current')).to_have_text('Before replacement')
            p.evaluate('''()=>{const sid=S.session.session_id;window.retired=LIVE_STREAMS[sid].source;
              LIVE_STREAMS[sid]={streamId:'turn',source:new EventTarget()};
              S.todos=INFLIGHT[sid].todos=[{content:'Replacement snapshot',status:'pending'}];
              S.todoStateMeta=INFLIGHT[sid].todoStateMeta={ts:200};
              retired.dispatchEvent(new MessageEvent('todo_state',{data:JSON.stringify({ts:900,todos:[]})}));
            }''')
            expect(p.locator('.ct-plan-current')).to_have_text('Replacement snapshot')
            self.todo(p,'Older event on new source',150)
            expect(p.locator('.ct-plan-current')).to_have_text('Replacement snapshot')

    def test_terminal_native_first(self):
        with self.page() as (p,_):
            self.attach(p)
            p.evaluate("emit('apperror',{type:'rate_limit',message:'Synthetic upstream refusal'})")
            p.wait_for_function('()=>!S.activeStreamId && !S.busy')
            expect(p.locator('#messages')).to_contain_text('Rate limit reached')
            expect(p.locator('.ct-alert-count')).to_have_attribute('data-signal','red')
            p.evaluate('_dispatchExtensionTurnLifecycle("turn:error","tower-fixture","foreign-turn",{status:"fake"})')
            expect(p.locator('.ct-alert-count')).to_have_text('1')
            p.evaluate("startFixture('new-turn')")
            p.wait_for_function("()=>LIVE_STREAMS[S.session.session_id]?.streamId==='new-turn'")
            p.evaluate('_dispatchExtensionTurnLifecycle("turn:error","tower-fixture","turn",{status:"fake"})')
            expect(p.locator('.ct-alert-count')).to_be_hidden()

    def test_highlighter_parity(self):
        text=('We decided to keep the existing interface because the new route would break callers. '
              'This is ordinary setup prose. All 24 checks passed after the timeout was fixed.\n\n'
              'We cannot proceed until the user gives explicit approval. This is another ordinary sentence.')
        ref=(GALLERY/'scripts/control-tower-thought-rules.mjs').as_uri()
        spec="import {highlight} from "+json.dumps(ref)+"; const s="+json.dumps(text)+"; console.log(JSON.stringify(highlight(s+' ').map(x=>s.slice(x.start,x.end))));"
        expected=json.loads(subprocess.check_output(['node','--input-type=module','-e',spec],text=True))
        self.assertTrue(expected)
        with self.page() as (p,_):
            p.evaluate('''reasoning=>{S.messages.push({role:'assistant',content:'Done.',reasoning});renderMessages()}''',text)
            p.locator(LAUNCH).click()
            expect(p.locator('.ct-thought-text')).to_have_text(text)
            self.assertEqual(p.locator('.ct-thought-text mark.ct-soft').all_text_contents(),expected)

    def test_fast_terminal_consecutive(self):
        with self.page() as (p,_):
            self.attach(p)
            alert=p.locator('.ct-alert-count')
            expect(alert).to_be_hidden()
            for turn in ('quick-1','quick-2'):
                p.evaluate('''id=>{
                  startFixture(id);
                  if (LIVE_STREAMS[S.session.session_id]?.streamId!==id) throw Error('native stream absent');
                  emit('apperror',{type:'rate_limit',message:'Synthetic upstream refusal'});
                }''',turn)
                p.wait_for_function('()=>!S.activeStreamId && !S.busy')
                expect(p.locator('#messages')).to_contain_text('Rate limit reached')
                expect(alert).to_have_attribute('data-signal','red')
                next_id=turn+'-control'
                p.evaluate('''([id,prev])=>{
                  startFixture(id);
                  _dispatchExtensionTurnLifecycle('turn:error','other-fixture',id,{});
                  _dispatchExtensionTurnLifecycle('turn:error',S.session.session_id,prev+'-stale',{});
                }''',[next_id,turn])
                expect(alert).to_be_hidden()
                p.evaluate("emit('apperror',{type:'rate_limit',message:'Fixture settlement'})")
                p.wait_for_function('()=>!S.activeStreamId && !S.busy')

    def test_decision_focus(self):
        for width in (1440,390):
            with self.subTest(width=width), self.page(width) as (p,posts):
                p.evaluate('''()=>{
                  S.messages.push({role:'assistant',content:'```decisions\\nfixture\\n```'});
                  renderMessages();
                  const card=document.createElement('section');card.className='hdc-card';
                  card.dataset.hdc='fixture';card.textContent='Review choices';
                  document.querySelector('#messages [data-role="assistant"] .msg-body').append(card);
                }''')
                p.locator(LAUNCH).click()
                jump=p.locator('.ct-prompt-jump');expect(jump).to_contain_text('decision',ignore_case=True)
                jump.press('Enter')
                expect(p.locator('.hdc-card[data-hdc="fixture"]')).to_be_focused()
                if width==390: expect(p.locator('dialog[open]')).to_have_count(0)
                p.locator('#msg').focus()
                self.assertIsNone(p.locator('.hdc-card[data-hdc="fixture"]').get_attribute('tabindex'))
                self.assertFalse(posts)


def row(id,parent,**fields):
    return dict(session_id=id,parent_session_id=parent,profile='default',source_tag='subagent',title=id)|fields

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--core',required=True,type=Path)
    parser.add_argument('--core-pin',required=True,choices=(REVIEW_PIN,GALLERY_PIN),help='Provenance of the clean local Core export')
    parser.add_argument('--entry',type=Path,default=GALLERY/'extensions/control-tower')
    parser.add_argument('cases',nargs='*')
    parser.add_argument('--browser',default='chromium',choices=('chromium','firefox','webkit'))
    args=parser.parse_args()
    CORE=args.core.resolve(strict=True)
    if not (CORE/'server.py').is_file(): parser.error('--core must point to a clean Core checkout or export')
    cases=args.cases
    if args.core_pin==GALLERY_PIN:
        if set(cases)-set(READ_ONLY_CASES): parser.error('Only read-only cases are permitted on the older Core pin')
        cases=cases or READ_ONLY_CASES
    print(f'Core export pin (caller supplied): {args.core_pin}',flush=True)
    ENTRY=args.entry.resolve(strict=True)
    print(f'Candidate SHA256 {hashlib.sha256((ENTRY/"assets/control-tower.js").read_bytes()).hexdigest()}',flush=True)
    with server(ENTRY) as URL, sync_playwright() as pw:
        BROWSER=getattr(pw,args.browser).launch(**({**({'executable_path':os.environ['TOWER_CHROMIUM']} if os.environ.get('TOWER_CHROMIUM') else {}),'args':['--no-first-run','--disable-background-networking']} if args.browser=='chromium' else {}))
        print(f'{args.browser} {BROWSER.version} at {URL}',flush=True)
        try:
            loader=unittest.defaultTestLoader
            tests=loader.loadTestsFromNames(['Review.'+n for n in cases],sys.modules[__name__]) if cases else loader.loadTestsFromTestCase(Review)
            result=unittest.TextTestRunner(verbosity=2).run(tests)
        finally:
            BROWSER.close()
    sys.exit(not result.wasSuccessful())
