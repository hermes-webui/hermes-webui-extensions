(() => {
  'use strict';
  const ext = window.hermesExt?.register?.('control-tower');
  if (!ext?.settings?.supported) return;
  // Native settings and display primitives.
  const parts = {model:'Model & context', spend:'Chat spend', quota:'Quotas', agents:'Agents', plan:'Plan', thoughts:'Thoughts'};
  const number = new Intl.NumberFormat();
  const decimal = new Intl.NumberFormat(undefined, {maximumFractionDigits:1});
  const dollars = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', minimumFractionDigits:2, maximumFractionDigits:5});
  const numeric = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const txt = (v, limit=160) => typeof v === 'string' ? v.slice(0,limit).trim() : '';
  // Version-pinned Core adapter. No host globals or selectors outside this block.
  /* global S, INFLIGHT, LIVE_STREAMS, _loadingSessionId, _approvalPendingBySession, _clarifyPendingBySession, _currentReasoningEffort, _sessionStreamSessionId, _sessionEventSource, _bgActiveTasks */
  const core = {
    mountPoint:()=>document.querySelector('#mainChat'),
    state:()=>typeof S==='object' ? S : null,
    loading:()=>typeof _loadingSessionId==='string' ? _loadingSessionId : null,
    hasFlight:()=>typeof INFLIGHT==='object' && INFLIGHT!==null,
    flight:sid=>typeof INFLIGHT==='object' ? INFLIGHT?.[sid] : null,
    stream:sid=>typeof LIVE_STREAMS==='object' ? LIVE_STREAMS?.[sid] : null,
    approval:sid=>typeof _approvalPendingBySession!=='undefined' && typeof _approvalPendingBySession?.has==='function' && _approvalPendingBySession.has(sid),
    clarify:sid=>typeof _clarifyPendingBySession!=='undefined' && typeof _clarifyPendingBySession?.has==='function' && _clarifyPendingBySession.has(sid),
    promptCard:kind=>document.querySelector(kind==='approval'?'#approvalCard.visible':'#clarifyCard.visible'),
    promptParts:card=>({toggle:card.querySelector('button[aria-expanded="false"][id$="Collapse"]'),target:card.querySelector('span#approvalHeading,span#clarifyHeading')}),
    decision:()=>{
      const rendered=[...document.querySelectorAll('#mainChat [data-role="assistant"]')].findLast(row=>!row.closest('#liveAssistantTurn,[data-live-assistant="1"],[data-live-assistant-turn="1"],[data-live-stream-owned="1"]') && row.querySelector('.msg-body')?.textContent.trim());
      return rendered?.querySelector('.hdc-card[data-hdc]:not(.hdc-locked)');
    },
    composer:()=>document.querySelector('#mainChat .composer-box > .composer-footer'),
    composerInput:()=>document.querySelector('#mainChat #msg'),
    surface:node=>node?.closest('.layout > main.main'),
    visibleChat:node=>!!node?.closest('#mainChat')?.getClientRects().length,
    reasoning:()=>{
      const wrap=document.querySelector('#composerReasoningWrap');
      return wrap && typeof _currentReasoningEffort==='string' && (_currentReasoningEffort || wrap.style.display!=='none') ? txt(_currentReasoningEffort,24) || 'default' : '';
    },
    compressing:sid=>{
      const info=window._compressionUi;
      return (info?.sessionId===sid && info.phase==='running') || !!document.querySelector('#mainChat [data-live-compression-card="1"][data-compression-started-at]');
    },
    backgroundStream:sid=>typeof _sessionStreamSessionId==='string' && _sessionStreamSessionId===sid && typeof _sessionEventSource!=='undefined'?_sessionEventSource:null,
    backgroundCount:()=>typeof _bgActiveTasks==='object' ? _bgActiveTasks?.size || 0 : 0,
    steer:()=>document.querySelector('#mainChat .steer-indicator'),
    subscribe:(listener)=>['turn:start','turn:complete','turn:error','turn:cancel'].map(type=>ext.events?.on?.(type,event=>listener(type,event))),
    routes:{status:'/api/extensions/status',agents:'/api/sessions?exclude_hidden=1',quota:provider=>`/api/provider/quota?provider=${encodeURIComponent(provider)}`},
  };
  const state=core.state;
  const activateKey=event=>!event.isComposing && (event.key==='Enter' || event.key===' ');
  const containActivation=event=>{ if (activateKey(event)) event.stopPropagation(); };
  let releasePromptFocus, focusedJumpTarget;
  function focusPromptLabel(target, passiveLabel=true) {
    releasePromptFocus?.();
    if (!target) return;
    const previous=target.getAttribute('tabindex');
    const hooks=new AbortController();
    focusedJumpTarget=target;
    releasePromptFocus=()=>{
      releasePromptFocus=null; focusedJumpTarget=null;
      hooks.abort();
      if (target.getAttribute('tabindex')!=='-1') return;
      if (previous===null) target.removeAttribute('tabindex');
      else target.setAttribute('tabindex',previous);
    };
    const suppress=event=>{
      if (event.target===target && activateKey(event)) { event.stopPropagation(); event.preventDefault(); }
    };
    target.tabIndex=-1;
    if (passiveLabel) for (const type of ['keydown','keyup']) target.addEventListener(type,suppress,{signal:hooks.signal});
    target.addEventListener('blur',releasePromptFocus,{once:true,signal:hooks.signal});
    target.focus({preventScroll:true});
    if (document.activeElement!==target) releasePromptFocus?.();
  }
  const profile = v => txt(v) || 'default';
  const profileIn=(value,chat)=>{
    const name=profile(value);
    return chat?.activeProfileIsDefault===true && name===profile(chat.activeProfile) ? 'default' : name;
  };
  const monitorIdentity=chat=>{
    const session=chat?.session;
    const scope=profileIn(chat?.activeProfile,chat);
    return session?.session_id && !core.loading() && profileIn(session.profile,chat)===scope
      ? JSON.stringify([scope,session.session_id]) : '';
  };
  const el = (tag, cls='', value='') => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value) node.textContent = value;
    return node;
  };
  const button = (cls, label) => {
    const node = el('button', cls, label);
    node.type = 'button';
    return node;
  };
  const note = text => el('p','ct-note',text);
  function row(label, value) {
    const item = el('div','ct-row');
    item.append(el('span','ct-label',label), el('span','ct-value',value));
    return item;
  }
  function gauge(label, pct, threshold) {
    const bar = el('div','ct-gauge');
    bar.setAttribute('role','meter');
    bar.setAttribute('aria-label',label);
    bar.setAttribute('aria-valuemin','0');
    bar.setAttribute('aria-valuemax','100');
    const bounded = Math.min(100,Math.max(0,pct));
    bar.setAttribute('aria-valuenow',String(bounded));
    bar.setAttribute('aria-valuetext',`${decimal.format(pct)}%`);
    const fill = el('span','ct-fill');
    fill.style.width = `${bounded}%`;
    bar.append(fill);
    if (numeric(threshold) && threshold <= 100) {
      const tick = el('span','ct-threshold');
      tick.style.left = `${threshold}%`;
      tick.setAttribute('aria-hidden','true');
      bar.append(tick);
    }
    return bar;
  }
  // Dock lifecycle and per-chat state.
  const cards = new Map();
  let body, modelCard, modelHead, alerts, bg;
  let launch, dock, phone, status, statusText, statusCard, focusButton, closeButton, focus = false, opened = false;
  const narrow = matchMedia('(max-width: 1100px)');
  let key = '', modelKey = '', active = {}, activity, motion = 'idle';
  const panels = new Map();
  const requests = new Map();
  function clearRequest(part) {
    const request=requests.get(part);
    clearTimeout(request?.timer);
    request?.controller?.abort();
    requests.delete(part);
  }
  function resetData() {
    releasePromptFocus?.();
    for (const part of requests.keys()) clearRequest(part);
    if (dock?.contains(document.activeElement) && document.activeElement !== closeButton) closeButton.focus({preventScroll:true});
    for (const {body,section} of panels.values()) {body.replaceChildren();section.querySelector('.ct-stream-aside')?.remove();}
    for (const panel of panels.values()) { panel.sig = ''; panel.view?.controller?.abort(); panel.view = null; }
    key = '';
    activity = null;
    modelKey = '';
  }
  function closePanel(restore = true) {
    if (!opened) return;
    opened = false;
    releasePromptFocus?.();
    streamWatch?.controller.abort(); bgWatch?.controller.abort(); streamWatch=null; bgWatch=null; observations=null;
    phone?.close();
    dock?.remove();
    focus = false;
    launch?.setAttribute('aria-expanded','false');
    resetData();
    if (restore) launch?.focus();
  }
  const templateOrder = ['model','agents','thoughts'];
  function cardOrder() {
    const entered = (active.card_order || '').split(',').map(x=>x.trim().toLowerCase());
    const order=[...new Set([...entered.filter(x=>templateOrder.includes(x)),...templateOrder])];
    return order;
  }
  const iconPaths = {
    model:'M4 13V5h16v8M7 17h10m-5-4v4M2 13h20', spend:'M4 4h16v16l-4-2-4 2-4-2-4 2V4Zm5 5h6m-6 4h6',
    agents:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
    thoughts:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0Z'
  };
  function icon(name) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true'); svg.classList.add('ct-icon',`ct-icon-${name}`);
    path.setAttribute('d',iconPaths[name]); svg.append(path); return svg;
  }
  function cardHeader(id,label) {
    const header=el('header','ct-card-head');
    const title=el('h3');
    const fold=button('ct-fold',''); fold.append(icon(id),el('span','ct-card-title',label)); title.append(fold);
    const foldKey=`folded:${id}`;
    fold.addEventListener('click',()=>{
      const card=header.closest('.ct-card');
      const folded=card.dataset.folded!=='true';
      if (ext.storage.set(foldKey,folded)) tick();
    },{signal});
    const grip=button('ct-grip','⠿'); grip.setAttribute('aria-label',`Reorder ${label} (Alt+Up or Alt+Down)`);
    function place(target) {
      const order=cardOrder(), from=order.indexOf(id);
      if (target<0 || target>=order.length || target===from) return;
      order.splice(from,1); order.splice(target,0,id);
      ext.settings.set('card_order',order.join(',')); tick();
    }
    grip.addEventListener('keydown',e=>{
      if (!e.altKey || !['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault(); place(cardOrder().indexOf(id)+(e.key==='ArrowUp'?-1:1));
    },{signal});
    grip.addEventListener('pointerdown',e=>{ if(e.button===0) grip.setPointerCapture(e.pointerId); },{signal});
    grip.addEventListener('pointerup',e=>{
      if (!grip.hasPointerCapture(e.pointerId)) return;
      const card=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ct-card');
      if (card && dock.contains(card)) place(cardOrder().indexOf(card.dataset.card));
    },{signal});
    const lamp=el('span','ct-card-lamp');
    lamp.setAttribute('role','img'); lamp.setAttribute('aria-label','No status');
    header.append(lamp,title);
    if (id==='model') header.append(el('span','ct-alert-count'));
    if (id==='agents') header.append(el('span','ct-bg-count'));
    if (id==='agents') header.append(el('span','ct-agent-head-summary'));
    header.append(grip); return header;
  }
  function makeCard(id,label) {
    const card=el('section','ct-card ct-instruments');card.dataset.card=id; card.append(cardHeader(id,label));return card;
  }
  function mount(main) {
    const mobile = narrow.matches && typeof phone.showModal === 'function';
    launch.setAttribute('aria-haspopup',mobile ? 'dialog' : 'false');
    if (!opened) return;
    const focused = dock.contains(document.activeElement) ? document.activeElement : null;
    if (mobile) {
      if (dock.parentNode !== phone) phone.append(dock);
      if (!phone.open) { phone.showModal(); (focused || closeButton).focus({preventScroll:true}); }
    } else {
      const wasModal = phone.open;
      if (wasModal) phone.close();
      if (main.nextElementSibling !== dock) main.after(dock);
      if (wasModal) (focused || closeButton).focus({preventScroll:true});
    }
  }
  function launchPanel(main) {
    if (opened) { closePanel(); return; }
    if (!dock) {
      phone = el('dialog','ct-phone');
      phone.setAttribute('aria-labelledby','ct-title');
      phone.addEventListener('cancel', event => { event.preventDefault(); closePanel(); },{signal});
      document.body.append(phone);
      dock = el('aside','ct-shell');
      dock.id = 'ct-panel';
      dock.setAttribute('aria-labelledby','ct-title');
      dock.addEventListener('keyup',containActivation,{signal});
      dock.addEventListener('keydown', event => {
        containActivation(event);
        if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); closePanel(); }
      },{signal});
      const header = el('header','ct-header');
      const title = el('div');
      title.append(el('p','ct-kicker','SESSION MONITOR'));
      const heading = el('h2','','Control Tower');
      heading.id = 'ct-title';
      title.append(heading);
      const controls = el('div','ct-controls');
      focusButton = button('ct-focus','Focus');
      focusButton.setAttribute('aria-pressed','false');
      focusButton.addEventListener('click', () => {
        const stream = panels.get('thoughts').view;
        const follow = !stream || atTail(stream.scroll);
        focus = !focus;
        tick();
        if (follow && stream) stream.scroll.scrollTop = stream.scroll.scrollHeight;
      },{signal});
      closeButton = button('ct-close','×');
      closeButton.setAttribute('aria-label','Close Control Tower');
      closeButton.addEventListener('click', () => closePanel(),{signal});
      controls.append(focusButton,closeButton);
      header.append(title,controls);
      status = el('div','ct-status');
      status.setAttribute('role','status');
      status.append(el('span','ct-turn-dot'),statusText=el('span','ct-status-text'));
      const promptJump=button('ct-prompt-jump',''); promptJump.hidden=true;
      promptJump.addEventListener('click',()=>{
        const chat=state(), sid=chat?.session?.session_id;
        if (!sid || monitorIdentity(chat)!==key) return;
        const prompt=inputPrompt(chat,sid);
        if (!prompt?.node) return;
        if (phone?.open) closePanel(false);
        const {toggle,target}=core.promptParts(prompt.node);
        toggle?.click();
        prompt.node.scrollIntoView({block:'nearest',behavior:'instant'});
        if (prompt.kind==='decision') focusPromptLabel(prompt.node,false);
        else focusPromptLabel(target);
      },{signal});
      status.append(promptJump);
      status.firstChild.setAttribute('aria-hidden','true');
      statusCard=el('section','ct-card ct-turn-card');
      statusCard.setAttribute('aria-label','Turn status');
      statusCard.append(status);
      body=el('div','ct-body');
      modelCard=makeCard('model','Model & spend');
      modelHead=modelCard.firstChild; alerts=modelHead.querySelector('.ct-alert-count');
      cards.set('model',modelCard); body.append(modelCard);
      for (const [id,label] of Object.entries(parts)) {
        const section = el('section','ct-part');
        section.dataset.part = id;
        const content = el('div','ct-content');
        if (['model','spend','quota','plan'].includes(id)) section.append(content);
        else section.append(cardHeader(id,label),content);
        section.hidden = true;
        panels.set(id,{section,body:content,sig:'',view:null});
        if (['model','spend','quota'].includes(id)) modelCard.append(section);
        else if (id==='thoughts') content.before(panels.get('plan').section);
        if (!['model','spend','quota','plan'].includes(id)) { section.classList.add('ct-card'); section.dataset.card=id; cards.set(id,section); body.append(section); }
      }
      bg=cards.get('agents').querySelector('.ct-bg-count');
      dock.append(header,statusCard,body);
    }
    opened = true;
    launch.setAttribute('aria-expanded','true');
    mount(main);
    tick();
    queue();
    if (phone.open) closeButton.focus();
  }
  // Shared rendering and same-origin telemetry cache.
  function panelData(id, sig, draw) {
    const part = panels.get(id);
    if (part.sig === sig) return;
    part.sig = sig;
    const previous=document.activeElement;
    const focusId=part.body.contains(previous) ? previous.dataset.ctFocus : null;
    part.body.replaceChildren(...draw());
    if (focusId) {
      const next=[...part.body.querySelectorAll('[data-ct-focus]')].find(node=>node.dataset.ctFocus===focusId);
      (next || part.section.closest('.ct-card')?.querySelector('.ct-fold') || launch)?.focus({preventScroll:true});
    }
  }
  function requestOwner() {
    const chat=state(); return JSON.stringify([monitorIdentity(chat),profile(chat?.activeProfile),chat?.activeProfileIsDefault===true,chat?.activeStreamId||'',chat?.session?.model||'',chat?.session?.model_provider||'']);
  }
  function requestEnabled(part) {
    const prefs=ext.settings.values;
    if (part==='agents') return prefs.agents===true && !focus;
    if (part.startsWith('quota')) return !focus && !ext.storage.get('folded:model',false) && (prefs.quota===true || prefs.spend===true);
    return false;
  }
  function getData(part, url, signature, interval, select) {
    let cache = requests.get(part);
    const owner=requestOwner();
    const source=core.stream(state()?.session?.session_id)?.source;
    if (cache && (cache.signature !== signature || cache.owner!==owner || cache.source!==source)) { clearRequest(part); cache = null; }
    if (!cache) {
      cache = {signature,owner,source,due:0};
      requests.set(part,cache);
    }
    if (!cache.controller && Date.now() >= cache.due) {
      const controller = new AbortController();
      cache.controller = controller;
      const ownsRequest=()=>opened && !document.hidden && cache.controller===controller && requests.get(part)===cache && requestOwner()===owner && core.stream(state()?.session?.session_id)?.source===source && requestEnabled(part);
      const fail=()=>{ if (ownsRequest()) { cache.result=undefined; cache.failed=true; } };
      const timer = cache.timer = setTimeout(() => { fail(); controller.abort(); },10000);
      fetch(url, {credentials:'same-origin', redirect:'error', signal:controller.signal})
        .then(response => {
          if (!response.ok) throw new Error('Request failed');
          return response.json();
        }).then(data => {
          if (controller.signal.aborted || !ownsRequest()) return;
          cache.result=select(data); cache.failed=false;
        })
        .catch(() => { if (!controller.signal.aborted) fail(); })
        .finally(() => { clearTimeout(timer); cache.controller = null; cache.due = requestOwner()===owner ? Date.now()+interval : 0; });
    }
    return cache;
  }
  function latestMessage(chat) {
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    for (let i=messages.length-1, limit=Math.max(0,messages.length-50); i>=limit; i--) {
      const m = messages[i];
      if (m?.role === 'user') break;
      if (m?.role === 'assistant' && !m._live && (m._turnUsage || m._turnDuration || m.content || m.reasoning)) return m;
    }
    return {};
  }
  // Model, chat spend and quota instruments.
  function modelPanel(chat, session, usage, last) {
    const routing = last._gatewayRouting || session.gateway_routing;
    const served = txt(last._usedModel || routing?.used_model);
    const usedProvider = txt(routing?.used_provider);
    const failover = routing?.has_failover === true;
    const name = txt(session.model) || 'No model reported';
    const provider=txt(session.model_provider);
    const fast=session.fast_mode===true || chat.fastMode===true || session.service_tier==='priority';
    const effort=fast?'fast':Object.hasOwn(session,'reasoning_effort') ? txt(session.reasoning_effort,24) || 'default' :
      core.reasoning();
    const estimate = usage.post_compression_context_tokens_estimate;
    const used = estimate > 0 ? estimate : usage.last_prompt_tokens;
    const windowSize = usage.context_length;
    const threshold = usage.threshold_tokens;
    const ctx = numeric(used) && used > 0 && numeric(windowSize) && windowSize > 0;
    const lastUsage = last._turnUsage || {};
    const duration=last._turnDuration;
    const first=numeric(last._firstTokenMs) && last._firstTokenMs>0 ? last._firstTokenMs/1000 : NaN;
    const rate=(n,t)=>numeric(n) && numeric(t) && t>0 && Number.isFinite(n/t) ? decimal.format(n/t) : '—';
    const speed=`Pre ${rate(lastUsage.input_tokens,first)} · Dec ${rate(lastUsage.output_tokens,duration-first)} tok/s`;
    const toolCalls=[], results=[];
    const history=chat.messages || [];
    for (let i=history.lastIndexOf(last); i>=0 && history[i]?.role!=='user'; i--) {
      const m=history[i];
      if (Array.isArray(m?.tool_calls)) toolCalls.push(...m.tool_calls);
      if (m?.role==='tool') results.push(m);
    }
    const ids = new Set(toolCalls.map(t => t?.id).filter(Boolean));
    const edits = toolCalls.filter(t => ['patch','apply_patch','write_file','edit_file','replace'].includes(t?.function?.name || t?.name)).length;
    const failures=new Set([...results,...(chat.toolCalls||[])].filter(t=>t?.is_error===true && ids.has(t.tool_call_id||t.tool_id||t.id)).map(t=>t.tool_call_id||t.tool_id||t.id));
    const count=Number.isInteger(session.compression_count) && session.compression_count>=0 ? session.compression_count : session._compression_segment_count>0 ? session._compression_segment_count-1 : null;
    const compressing=core.compressing(session.session_id);
    const turn = [duration,last._turnTps,lastUsage.estimated_cost,lastUsage.cache_hit_percent];
    const samples=[numeric(turn[2])?dollars.format(turn[2]):'—',`cache ${numeric(turn[3]) ? decimal.format(turn[3])+'%' : '—'}`,numeric(turn[1])?`${decimal.format(turn[1])} tok/s`:'—'];
    panelData('model',JSON.stringify([name,provider,effort,served,usedProvider,failover,used,windowSize,threshold,estimate,turn,speed,toolCalls.length,edits,failures.size,count,compressing,active.compress_amber,active.compress_red,!!history.includes(last)]),() => {
      const headline=el('p','ct-model',name);
      if (effort || provider) headline.append(el('span','ct-model-tag',` · ${[effort,provider].filter(Boolean).join(' · ')}`));
      const nodes=[headline];
      if (failover || (served && served !== name) || (usedProvider && usedProvider !== provider)) {
        nodes.push(note(`${failover ? 'Failover' : 'Served'}: ${served || name}${usedProvider ? ` via ${usedProvider}` : ''}`));
      }
      if (ctx) {
        const pct = used/windowSize*100;
        const ctxrow=row('CONTEXT',`${number.format(used)} / ${number.format(windowSize)} · ${decimal.format(pct)}%`);
        const bar=gauge('Context used',pct,numeric(threshold) ? threshold/windowSize*100 : null); bar.classList.add('ct-segmented'); if (threshold>0 && used>=threshold*.85) bar.dataset.signal='amber';
        nodes.push(ctxrow,bar);
      } else nodes.push(note('Context telemetry not available yet.'));
      nodes.push(row('Cost',samples.join(' · ')));
      nodes.push(row('Last turn',history.includes(last) ? `${numeric(duration)?decimal.format(duration)+'s':'—'} · ${toolCalls.length} tools · ${edits} edits · ${failures.size} err` : '—'));
      if (failures.size) { const lamp=el('span','ct-lamp'); lamp.dataset.signal='red'; lamp.title='Tool errors'; nodes.at(-1).firstChild.prepend(lamp); }
      nodes.push(row('Speed',speed));
      const compressed=row('Compressed',`${count ?? '—'}${compressing ? ' · compressing now' : ''}`);
      if (count!==null) {
        const amber=Math.max(1,active.compress_amber||2), red=Math.max(amber+1,active.compress_red||3);
        const status=count>=red?'red':count>=amber?'amber':'green';
        const dot=el('span','ct-lamp');dot.dataset.signal=status;compressed.firstChild.prepend(dot);
        compressed.dataset.signal=status;
        if(status==='red') compressed.title='Time to hand off to a fresh chat.';
      }
      nodes.push(compressed);
      return nodes;
    });
  }
  function spendPanel(usage) {
    const cost=usage.estimated_cost;
    panelData('spend',JSON.stringify(cost ?? null),()=>{
      const line=row('CHAT SPEND',`api ${numeric(cost)?dollars.format(cost):'—'}`);
      line.classList.add('ct-spend-line'); line.tabIndex=0; line.dataset.ctFocus='chat-spend';
      line.title='Core list-price estimate in USD for this chat; not a bill.';
      return [line];
    });
  }
  const minute=60_000, hour=60*minute;
  const samples = new Map();
  function compactTime(ms) {
    const mins=Math.max(1,Math.ceil(ms/minute)), hrs=Math.floor(mins/60);
    return hrs>=24 ? `${Math.floor(hrs/24)}d ${hrs%24}h` : hrs ? `${hrs}h${mins%60 ? ` ${mins%60}m` : ''}` : `${mins}m`;
  }
  function recordQuota(previous,reset,now,used) {
    const points=previous?.reset===reset && Array.isArray(previous.points) ? previous.points : [];
    const filtered=points.filter(p=>Array.isArray(p) && numeric(p[0]) && numeric(p[1]) && p[0]<now && now-p[0]<=6*hour);
    return {reset,points:[...filtered,[now,used]].slice(-48)};
  }
  function forecast(points, now, resets, left) {
    const rows=(points||[]).filter(p=>p[0]>=now-6*hour);
    if (rows.length<3 || rows.at(-1)[0]-rows[0][0]<30*minute) return null;
    let delta=0, elapsed=0;
    for (let i=1;i<rows.length;i++) {
      const gap=rows[i][0]-rows[i-1][0], change=rows[i][1]-rows[i-1][1];
      if (change>0 && gap>0 && gap<=30*minute) { delta+=change; elapsed+=gap; }
    }
    if (!delta) return {state:'green',detail:'On track at the observed pace (estimate).'};
    const until=resets-now, remaining=left*elapsed/delta;
    if (remaining < until*.9) return {state:'red',detail:`At the current pace, allowance runs out ~${compactTime(until-remaining)} before reset (estimate).`};
    if (remaining <= until*1.1 || elapsed<10*minute) return {state:'amber',detail:'The estimated time to run out is close to reset, or the pace is uncertain.'};
    return {state:'green',detail:'On track at the observed pace (estimate).'};
  }
  function quotaView(data, provider) {
    if (data?.status !== 'available' || data.provider !== provider) return null;
    const windows=Array.isArray(data.account_limits?.windows)?data.account_limits.windows.slice(0,12):[];
    return {windows:windows.filter(w=>numeric(w?.remaining_percent)&&w.remaining_percent<=100).map(w=>({label:txt(w.label)||'Allowance',pct:w.remaining_percent,reset:txt(w.reset_at || data.next_reset_at,64)})),balance:data.quota?.limit_remaining};
  }
  const subscriptions = ['anthropic','openai-codex'];
  const subscriptionNames = ['Claude','Codex'];
  function quotaPanel(session, signature) {
    const scope=profile(session.profile);
    const caches=subscriptions.map(name=>getData(`quota:${name}`,core.routes.quota(name),signature,120000,data=>{
      const view=quotaView(data,name);
      if (active.quota_forecast===true) for (const w of view?.windows || []) {
        if (!Number.isFinite(Date.parse(w.reset))) continue;
        const id=`quota:${JSON.stringify([scope,name,w.label])}`;
        const q=recordQuota(samples.get(id)||ext.storage.get(id,null),w.reset,Date.now(),100-w.pct);
        samples.delete(id); samples.set(id,q);
        while (samples.size>96) samples.delete(samples.keys().next().value);
        ext.storage.set(id,q);
      }
      return view;
    }));
    const provider=txt(session.model_provider);
    const credit=provider==='openrouter'?getData('quota',core.routes.quota('openrouter'),signature,120000,data=>quotaView(data,provider)).result:null;
    const now=Date.now();
    panelData('quota',JSON.stringify([caches.map(c=>[c.result,c.failed]),credit,Math.floor(now/minute),active.quota_forecast]),()=>{
      const track=el('div','ct-quota-strip');
      caches.forEach((cache,i)=>{
        const name=subscriptionNames[i], provider=subscriptions[i];
        const windows=cache.result?.windows||[];
        if (!windows.length) return;
        const options=windows.map(w=>{
          const reset=Date.parse(w.reset), id=`quota:${JSON.stringify([scope,provider,w.label])}`;
          const history=active.quota_forecast===true ? samples.get(id)||ext.storage.get(id,null) : null;
          const f=reset>now && history?.reset===w.reset ? forecast(history.points,now,reset,w.pct) : null;
          return {w,reset,f};
        });
        const priority=x=>x.w.pct<40 || x.f?.state==='red'?0:x.f?.state==='amber'?1:2;
        options.sort((a,b)=>priority(a)-priority(b)||a.w.pct-b.w.pct||(a.reset||Infinity)-(b.reset||Infinity));
        const selected=options[0], w=selected?.w;
        const cell=el('div','ct-quota-cell');
        const low=!!w && w.pct<40;
        cell.dataset.low=String(low);
        const details=windows.map(item=>`${item.label}: ${decimal.format(item.pct)}% left${Number.isFinite(Date.parse(item.reset))?` · resets ${new Date(item.reset).toLocaleString()}`:''}`).join(' / ');
        const lamp=el('span','ct-lamp');lamp.dataset.signal=!w?'off':low?'red':selected.f?.state || 'green';
        lamp.setAttribute('aria-hidden','true');
        const line=row(name,w?`${decimal.format(w.pct)}%`:'—');line.firstChild.prepend(lamp);
        if (selected?.reset>now) line.lastChild.append(el('span','ct-reset',` · ${compactTime(selected.reset-now)}`));
        cell.title=w?[details,low?'Low allowance (under 40%).':'',selected.f?.detail||''].filter(Boolean).join('\n'):(cache.failed||cache.result!==undefined?'Allowance unavailable':'Loading allowance');
        cell.append(line);
        if (w) {
          const bar=gauge(`${name} · ${w.label} remaining`,w.pct);
          bar.setAttribute('aria-valuetext',cell.title);bar.tabIndex=0;bar.dataset.ctFocus=`quota:${provider}`;cell.append(bar);
        }
        track.append(cell);
      });
      const creditRows=numeric(credit?.balance)?[row('Credit · USD',dollars.format(credit.balance))]:[];
      const pending=caches.some(c=>c.result===undefined && !c.failed);
      return track.childElementCount ? [track,...creditRows] : creditRows.length ? creditRows : [note(pending?'Loading allowances':'Subscription allowances unavailable')];
    });
  }
  // Delegated sessions.
  function agentView(data, sid, scope) {
    const chat=state();
    if (!Array.isArray(data?.sessions) || profileIn(data.active_profile,chat)!==scope) return null;
    const children=new Map(), aliases=new Map();
    const ids=values=>[...new Set(values.filter(value=>typeof value==='string' && value))];
    for (const item of data.sessions) {
      if (!item || typeof item.session_id!=='string' || !item.session_id || profileIn(item.profile,chat)!==scope) continue;
      if (!aliases.has(item.session_id)) aliases.set(item.session_id,ids([item._lineage_root_id,item._lineage_tip_id]));
      if ((item.source_tag || item.raw_source || item.session_source)!=='subagent') continue;
      for (const parent of ids([item.parent_session_id,item._parent_lineage_root_id,item._parent_lineage_tip_id])) {
        if (!children.has(parent)) children.set(parent,[]);
        children.get(parent).push(item);
      }
    }
    const queue=[sid], seen=new Set(queue), visited=new Set(), rows=[];
    for (let i=0;i<queue.length;i++) {
      const parent=queue[i];
      if (visited.has(parent)) continue;
      visited.add(parent);
      const ownAliases=aliases.get(parent)||[];
      for (const alias of ownAliases) { seen.add(alias); if (!visited.has(alias)) queue.push(alias); }
      for (const child of children.get(parent)||[]) {
        if (seen.has(child.session_id)) continue;
        seen.add(child.session_id);
        queue.push(child.session_id);
        // The list only signals WebUI stream membership, not delegated runner outcome.
        rows.push({id:child.session_id,title:txt(child.title)||'Delegated agent',model:txt(child.model),state:child.is_streaming===true?'Streaming':'Recorded'});
      }
    }
    rows.sort((a,b)=>Number(b.state==='Streaming')-Number(a.state==='Streaming'));
    return rows;
  }
  function agentsPanel(sid, scope) {
    const cache = getData('agents',core.routes.agents,key,8000,data=>agentView(data,sid,scope));
    const result = cache.result;
    const count = Number.isInteger(active.agent_slots) ? Math.min(24,Math.max(1,active.agent_slots)) : 12;
    const part = panels.get('agents');
    let focusedIndex=-1;
    if (part.view?.slots.length !== count) {
      focusedIndex = part.view?.slots.findIndex(slot=>slot.node===document.activeElement) ?? -1;
      const grid = el('div','ct-agent-grid');
      grid.style.setProperty('--ct-slots',String(count));
      grid.setAttribute('role','group');
      grid.setAttribute('aria-label','Delegated agent slots');
      const detail = el('div','ct-agent-detail');
      detail.id = 'ct-agent-detail';
      detail.hidden = true;
      part.view?.controller?.abort();
      const view = {slots:[],detail,selected:null,controller:new AbortController()};
      part.view = view;
      for (let i=0;i<count;i++) {
        const num = String(i+1).padStart(2,'0');
        const node = button('ct-agent',num);
        node.setAttribute('aria-controls',detail.id);
        const slot = {node,num,item:null};
        node.addEventListener('click', () => {
          view.selected = view.selected === slot.item?.id ? null : slot.item?.id;
          updateAgentDetail(view);
        },{signal:view.controller.signal});
        view.slots.push(slot);
        grid.append(node);
      }
      part.body.replaceChildren(grid,detail);
      view.summary=part.section.querySelector('.ct-agent-head-summary');
      part.sig = '';
    }
    const sig = JSON.stringify([result,cache.failed]);
    if (part.sig === sig) return;
    part.sig = sig;
    const view = part.view;
    const visible = (result || []).slice(0,count);
    const remaining = new Map(visible.map(item => [item.id,item]));
    for (const slot of view.slots) {
      const id = slot.item?.id;
      slot.item = remaining.get(id) || null;
      remaining.delete(id);
    }
    for (const slot of view.slots) {
      if (!slot.item && remaining.size) {
        const [id,item] = remaining.entries().next().value;
        slot.item = item;
        remaining.delete(id);
      }
      const {node,num,item} = slot;
      node.dataset.state = item?.state || 'Empty';
      node.textContent = num;
      node.title = item ? `Agent ${Number(num)} · ${item.state.toLowerCase()} · ${item.title}${item.model ? ` · ${item.model}` : ''}` : 'Empty slot';
      node.setAttribute('aria-label',`${num}, ${item ? `${item.state.toLowerCase()} · ${item.title}` : 'empty'}`);
      node.disabled = !item;
    }
    const running = (result || []).filter(item => item.state === 'Streaming').length;
    view.summary.textContent = cache.failed || result === null ? 'Agent status unavailable.' : !result ? 'Loading delegated agents…' :
      `${running} streaming · ${visible.length} of ${count}${result.length>count ? ` · +${result.length-count} not shown` : ''}`;
    if (focusedIndex>=0) {
      const target=view.slots[focusedIndex]?.node;
      (target && !target.disabled ? target : part.section.closest('.ct-card')?.querySelector('.ct-fold'))?.focus({preventScroll:true});
    }
    updateAgentDetail(view);
  }
  function updateAgentDetail(view) {
    const selected = view.slots.find(slot => slot.item?.id === view.selected && slot.item)?.item;
    view.detail.hidden = !selected;
    view.detail.textContent = selected ? `${selected.title} · ${selected.state}${selected.model ? ` · ${selected.model}` : ''}` : '';
    for (const {node,item} of view.slots) node.setAttribute('aria-expanded',String(!!selected && item === selected));
  }
  // Inlined ESM build of thought-rules.mjs for Core's classic script loader.
  const pickSentences=(()=>{
// Role evidence: strongest cue per role, with independent corroboration below.
const roles = {
  decision: [
    [6, /\b(?:i|we) (?:decided|choose|chose|will stick with|will proceed with)\b|\b(?:the decision is|the safest (?:option|path|approach) is)\b/i],
    [4, /\b(?:i|we)(?:'ll| will| should| must) (?:keep|leave|avoid|use|ship|only|not|preserve|limit|exclude|wait|stop)\b|\b(?:let's|better to) (?:keep|use|avoid|leave|stop|preserve)\b/i],
    [3, /\b(?:we should|i should|i'll|we'll|i will|we will|i need to|we need to|let's|i can)\b/i],
  ],
  finding: [
    [6, /\b(?:root cause|the problem is|the issue is|the reason is|this (?:explains|means|shows|confirms|proves)|turns out|(?:i|we) (?:found|confirmed|verified|discovered|noticed) (?:that|the)|(?:logs?|tests?|review|output|evidence) (?:shows?|confirmed|revealed|indicates?))\b/i],
    [4, /\b(?:because|caused by|due to|fails? (?:when|because|if)|(?:is|are) (?:missing|absent|empty|disabled|unchanged|different|identical|not supported)|does(?:n't| not) (?:support|include|exist|work|match|return|contain)|(?:actually|already) (?:uses?|contains?|has|does|is|exists?)|returns? (?:an? error|nothing)|the (?:difference|key|catch|important part) is)\b/i],
    [3, /\b(?:apparently|looks like|seems like|so (?:that|the|this|we|it)|which means|currently|instead of|only works|we have|i see|can see|but)\b/i],
  ],
  change: [
    [6, /\b(?:switch(?:ed|ing)? (?:over )?to|fall back to|fallback is|go back to|changing course|instead,? (?:i|we)(?:'ll| will| should)|(?:won't|will not) .{3,70}\b(?:instead|rather))\b/i],
    [4, /^(?:instead|rather than|alternatively|on second thought)\b|\b(?:new plan|change of plan)\b/i],
  ],
  risk: [
    [6, /\b(?:blocked (?:on|by|until)|(?:need|needs|requires?|awaiting|until) (?:the user's|your|explicit) (?:approval|confirmation|permission|decision|input)|ask (?:the user|you) (?:whether|if|to)|(?:risk|blocker) (?:is|of)|(?:could|would|will) (?:break|overwrite|delete|leak|lose|corrupt|expose)|cannot proceed|can't proceed)\b/i],
    [4, /\b(?:not (?:safe|allowed|authorized|approved|possible)|(?:can't|cannot) (?:verify|confirm|tell|assume|access|run|use)|would require|need to ask|may fail|might break|waiting (?:on|for)|won't be able to|before (?:continuing|proceeding)|unless (?:the user|we|you))\b/i],
    [3, /\b(?:risk|blocked|permission|approval|uncertain|ambiguous|potentially|concern|missing|unsafe|warning|unavailable|not sure|unable to)\b/i],
  ],
  outcome: [
    [6, /\b(?:all (?:\d+ )?(?:tests?|checks?) pass(?:ed)?|(?:passed|failed) \d+ (?:tests?|checks?)|(?:reduced|increased|improved|dropped|rose|fell) .{0,65}\bby \d|(?:tests?|checks?|build|run) (?:passed|failed|succeeded)|(?:results?|run) (?:showed|produced)|(?:successfully|now) (?:works?|passes?|renders?|starts?|returns?|runs?))\b/i],
    [4, /\b(?:passed|failed|succeeded|completed|fixed|reproduced|resolved|verified|confirmed|reduced|improved|correctly|works now|no (?:errors?|failures?|regressions?))\b/i],
  ],
};
const measurement = /\b\d+(?:\.\d+)?\s*(?:%|×|x\b|(?:ms|s|kb|kib|mb|mib|gb|gib|bytes?|tokens?|seconds?|minutes?|hours?|tests?|checks?|failures?|records?|rows?|[kmb])\b)|\b\d+\s*(?:\/|of|out of)\s*\d+\b/i;
const negative = /\b(?:not|never|no|none|nothing|without|cannot|neither|won't|[a-z]+n't)\b/i;
const committed = /\b(?:i|we)(?:'ll| (?:will|won't|decided|chose|must))\b/i;
const impact = /\b(?:otherwise|which means|so that|as a result|without|(?:only|even) if|the (?:same|only)|rather than|instead of|will therefore|because|unless|still|no longer|but)\b/i;
const speculation = /^(?:(?:okay|ok|hmm|wait|so|well)[,.: ]+)*(?:maybe|perhaps|i (?:wonder|guess|think|suspect)|we could|what if|could (?:it|we)|it (?:might|may|could) be)\b/i;
const routine = /^(?:(?:okay|ok|now|then|first|next|so|also)[,.: ]+)*(?:(?:i|we)(?:'ll|'m going to| (?:will|can|should|need to|have to|am going to))|let (?:me|us)|let's|need to|going to|time to) (?:just |quickly |now )?(?:check|look|read|open|inspect|run|review|try|see|grep|list|write|add|update|test|search|find|print|show|save|edit|create|remove|copy|compare|send|prepare|respond|summarize)\b/i;
const phraseStart = /^(?:[>*-]\s+|\d+[.)]\s+|[“„"'(]+\s*)+/u;
const words = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
function score(raw) {
  const text=raw.replace(phraseStart,'').replaceAll('’',"'");
  if (/^(?:#{1,6}\s|[`~]{2,}|[[{}])/.test(text)) return;
  const n=text.match(words)?.length ?? 0;
  if(n<5) return;
  const measured=measurement.test(text), neg=negative.test(text), commits=committed.test(text), consequence=impact.test(text);
  let best=0, kind;
  for(const k of Object.keys(roles)) {
    const hit=roles[k].find(([,re])=>re.test(text));
    if(!hit) continue;
    let v=hit[0];
    if(measured && (k==='finding'||k==='outcome')) v+=2;
    if(neg && (k==='finding'||k==='risk')) v++;
    if(commits && (k==='decision'||k==='change')) v++;
    if(consequence) v++;
    if(k==='change' && v>=6) v++; // A strong pivot outranks generic commitment.
    if(k==='risk' && v>=6) v++; // A concrete blocker outranks generic explanation.
    if(k==='outcome' && measured && hit[0]===6) v++;
    if(v>best) {best=v;kind=k;}
  }
  if(!kind) return;
  if(n<8) best--;
  if(n>22) best--;
  if(n>37) best--;
  if(routine.test(text)) best-=3;
  if(speculation.test(text)) best-=2;
  if(/\?[.!?]*[\]”"')]*$/.test(text)) best-=3;
  return {value:best,kind};
}

// A whitespace-confirmed terminal mark, not the current stream's bare final period.
// Work line by line to keep paragraph/fence boundaries independent of sentence scoring.
const terminals=/[.!?]+[”’"'\])]*(?=\s|$)/gu;
const abbreviation=/(?:\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|no|fig)|\b(?:[a-z]\.)+[a-z])\.$/i;
const stop=new Set('a an the this that these those to of for in on at by with from it is was are were be been being as and or i we you they he she my our your their will ll do does did now just then really basically currently actually so also only'.split(' '));
function fingerprint(text) {
  const plain=text.toLowerCase().replaceAll('’',"'");
  return {tokens:new Set((plain.match(words)??[]).filter(w=>!stop.has(w))), neg:negative.test(plain), numbers:(plain.match(/\d+(?:[.,]\d+)?/g)??[]).join(':')};
}
function duplicate(a,b,similarity) {
  if(a.neg!==b.neg||a.numbers!==b.numbers) return false;
  const large=Math.max(a.tokens.size,b.tokens.size);
  if(large===0) return false;
  let common=0;
  for(const w of a.tokens) if(b.tokens.has(w)) common++;
  return common/large>=similarity && (common>=3||common===large);
}

function createHighlighter({threshold=6,second=1,override=2,similarity=.8}={}) {
  return function highlight(text) {
    const sealed=[], open=[];
    let offset=0, fence='';
    const seal=()=>{sealed.push(...open.sort((a,b)=>a.start-b.start));open.length=0;};
    for(const line of text.split('\n')) {
      const end=offset+line.length;
      const marker=/^\s*(`{3,}|~{3,})(.*)$/.exec(line);
      if(fence) {
        if(marker&&marker[1][0]===fence[0]&&marker[1].length>=fence.length&&!marker[2].trim()) fence='';
      } else if(marker) {
        seal();fence=marker[1];
      } else if(!line.trim()) {
        seal();
      } else {
        let cursor=0;
        for(const match of line.matchAll(terminals)) {
          const edge=match.index+match[0].length;
          if(offset+edge===text.length) break;
          const chunk=line.slice(cursor,edge);
          if(match[0]==='.'&&abbreviation.test(chunk)) continue;
          const t=chunk.trimStart();
          const start=offset+edge-t.length;
          cursor=edge;
          const info=score(t);
          if(!info||info.value<threshold) continue;
          const fp=fingerprint(t);
          if(sealed.some(x=>duplicate(x.fp,fp,similarity))) continue;
          const same=open.findIndex(x=>duplicate(x.fp,fp,similarity));
          const weakest=open.length===2&&open[0].value>open[1].value?1:0;
          const replace=same>=0?same:open.length===2?weakest:-1;
          if(replace>=0&&info.value<open[replace].value+override) continue;
          if(open.length&&same<0&&info.value<threshold+second) continue;
          const candidate={start,end:offset+edge,fp,...info};
          if(replace>=0) open[replace]=candidate; else open.push(candidate);
        }
      }
      offset=end+1;
    }
    seal();
    return sealed.map(({start,end,kind})=>({start,end,kind}));
  };
}
const highlight=createHighlighter({threshold:3,second:2,override:2,similarity:.8});
    return highlight;
  })();
  const atTail = node => node.scrollHeight-node.clientHeight-node.scrollTop < 16;
  const strong = /(?:[A-Z]{0,2}[$€£]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:%|(?:px|ms|s|gb|mb|kb|gib|tok\/s|tokens?|hours?|minutes?)\b)|\b(?:decided|found|fixed|failed|broke|confirmed|switched|passed|blocked|instead|actually|wait|because)\b)/gi;
  const risky = /\b(?:risk|blocked|unsafe|warning|uncertain|approval|permission|unavailable)\b/gi;
  const riskyWord=new RegExp(risky.source,'i');
  function highlight(node,text,live=false) {
    const fragment=document.createDocumentFragment();
    const previous=node._ctHits || new Set(), next=new Set();
    let cursor=0;
    const budget=12_000;
    for (const span of pickSentences(live?text.slice(0,budget):text.slice(0,budget)+' ')) {
      fragment.append(text.slice(cursor,span.start));
      const value=text.slice(span.start,span.end);
      const soft=el('mark','ct-soft');let tail=0;
      const hits=[...value.matchAll(strong),...value.matchAll(risky)].sort((a,b)=>a.index-b.index);
      for (const m of hits) {
        if (m.index<tail || /[\w./`-]/.test(value[m.index-1]||'') || /[./`-][\w]/.test(value.slice(m.index+m[0].length,m.index+m[0].length+2))) continue;
        const end=m.index+m[0].length, hit=`${span.start+m.index}:${m[0]}`;
        next.add(hit);
        const key=el('span',riskyWord.test(m[0])?'ct-risk':'ct-strong',m[0]);
        if (live && motion==='flowing' && !previous.has(hit)) key.classList.add('ct-fresh');
        soft.append(value.slice(tail,m.index),key);tail=end;
      }
      soft.append(value.slice(tail));fragment.append(soft);cursor=span.end;
    }
    fragment.append(text.slice(cursor));node.replaceChildren(fragment);node._ctHits=next;
  }
  function highlightLive(node,text) {
    if (text.length>12_000) {
      if (!node._ctLong || !text.startsWith(node._ctText || '')) {
        node.replaceChildren(); node._ctLong={offset:0, tail:document.createTextNode('')}; node.append(node._ctLong.tail);
      }
      const long=node._ctLong;
      // Seal bounded blocks rather than forcing layout to reshape a giant growing text node.
      while (text.length-long.offset>6500) {
        const end=text.lastIndexOf('\n',long.offset+6000)+1;
        if (end<=long.offset) break;
        const block=el('span','ct-long-block',text.slice(long.offset,end));
        if (long.offset<12_000) highlight(block,block.textContent,true);
        long.tail.before(block); long.offset=end;
      }
      long.tail.data=text.slice(long.offset); node._ctText=text; return;
    }
    if (node._ctLong) { node._ctLong=null; node._ctLive=null; }
    if (!node._ctLive || !text.startsWith(node._ctText || '')) {
      const sealed=el('span'); const tail=document.createTextNode('');
      node.replaceChildren(sealed,tail); node._ctLive={sealed,tail,offset:0};
    }
    const live=node._ctLive;
    const tail=text.slice(live.offset);
    // Keep an incomplete paragraph plain. Newly completed text gets one bounded pass.
    const boundary=tail.lastIndexOf('\n\n');
    if (boundary>=0) {
      const block=el('span'); const stable=tail.slice(0,boundary+2);
      highlight(block,stable,true); live.sealed.append(block); live.offset+=stable.length;
    }
    const current=text.slice(live.offset);
    if (live.tail.data!==current || boundary>=0) {
      const chunk=el('span'); highlight(chunk,current,true);
      if (live.tail.nodeType===Node.TEXT_NODE) live.tail.replaceWith(chunk);
      else live.tail.replaceChildren(...chunk.childNodes);
      if (live.tail.nodeType===Node.TEXT_NODE) live.tail=chunk;
    }
    node._ctText=text;
  }
  const clockFace = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  // Core turn sources and visual kinetics.
  function currentFlight(chat,sid) {
    const flight=core.flight(sid);
    return chat.busy && chat.activeStreamId && flight?.streamId===chat.activeStreamId ? flight : null;
  }
  function inputPrompt(chat,sid) {
    if (core.approval(sid)) return {kind:'approval',node:core.promptCard('approval')};
    if (core.clarify(sid)) return {kind:'question',node:core.promptCard('question')};
    const messages=chat.messages;
    const last=Array.isArray(messages) ? messages.findLastIndex(m=>m?.role==='assistant' && !m._live && m.content) : -1;
    if (last<0) return null;
    const m=messages[last];
    const fenced=value=>typeof value==='string' && /(?:^|\n)\s*```decisions(?:\s|$)/.test(value);
    if (!fenced(m.content) && !(Array.isArray(m.content) && m.content.some(block=>block?.type==='text' && fenced(block.text)))) return null;
    const node=core.decision();
    return node ? {kind:'decision',node} : null;
  }
  const motionLabels={idle:'Idle',unavailable:'Unavailable',waiting:'Waiting',flowing:'Working',amber:'No output',red:'Stalled'};
  function updateTurn(chat,sid,valid) {
    const flight=valid ? currentFlight(chat,sid) : null;
    const now=Date.now();
    let seconds=0, running, toolOverdue;
    motion='idle';
    if (!valid || !chat.busy) activity=null;
    else if (!core.hasFlight() || (chat.activeStreamId && !flight)) { activity=null; motion='unavailable'; }
    else {
      const reasoning=flight?.lastReasoningText || '', reply=flight?.lastAssistantText || '';
      // Compare observable Core output, not connection keepalives or DOM repaints.
      const calls=Array.isArray(flight?.toolCalls) ? flight.toolCalls : [];
      const tools=JSON.stringify(calls.map(call=>[call?.id,call?.name,call?.done,call?.status]));

      const turn=chat.activeStreamId || null;
      if (!activity || (activity.turn!==turn && activity.turn!==null)) activity={turn,at:now,reasoning:'',reply:'',tools:'[]',charsPerSecond:0,toolClocks:new Map()};
      activity.turn=turn;
      const textChanged=reasoning!==activity.reasoning || reply!==activity.reply;
      const toolChanged=tools!==activity.tools;
      if (textChanged || toolChanged) {
        if (textChanged) {
          const growth=Math.max(0,reasoning.length+reply.length-activity.reasoning.length-activity.reply.length);
          const rate=growth*1000/Math.max(250,now-activity.at);
          activity.charsPerSecond=activity.charsPerSecond*.65+rate*.35;
        }
        Object.assign(activity,{at:now,reasoning,reply,tools});
      }
      const nextClocks=new Map();
      const toolLimit=active.tool_stall===0?Infinity:Math.max(60,numeric(active.tool_stall)?active.tool_stall:600)*1000;
      for (const [index,call] of calls.entries()) {
        if (call?.done!==false && call?.status!=='running') continue;
        running=call;
        const id=call.id || `${index}:${txt(call.name,100)}`;
        const stamp=call.started_at;
        const since=numeric(stamp) && stamp>0 ? stamp*(stamp<1e12?1000:1) : now;
        const at=textChanged ? now : (activity.toolClocks.get(id) ?? Math.min(now,since));
        nextClocks.set(id,at);
        const elapsed=now-at;
        if (elapsed>=toolLimit && (!toolOverdue || elapsed>toolOverdue.elapsed)) toolOverdue={call,elapsed};
      }
      if (activity.toolWasOverdue && !toolOverdue && !running) activity.recoveredAt=now;
      activity.toolWasOverdue=!!toolOverdue;
      activity.toolClocks=nextClocks;
      if (running || toolChanged) activity.at=now;
      const quiet=Math.max(0,now-activity.at);
      seconds=Math.floor(quiet/1000);
      const amber=numeric(active.stallAmber) && active.stallAmber>=5 ? active.stallAmber : 45;
      const red=numeric(active.stallRed) && active.stallRed>amber ? active.stallRed : Math.max(120,amber+1);
      motion=toolOverdue?'red':running?'flowing':seconds>=red?'red':seconds>=amber?'amber':quiet<5000 && (reasoning || reply) && !toolChanged?'flowing':'waiting';
      // A completed tool with no new tokens returns to waiting, including the next tick.
      if (toolChanged && !running && !textChanged) activity.awaitingText=true;
      if (textChanged) activity.awaitingText=false;
      if (!running && motion==='flowing' && activity.awaitingText) motion='waiting';
      if (!running && now-(activity.recoveredAt ?? -Infinity)<5000) motion='flowing';
      const pace=running?0:Math.min(2,Math.floor(activity.charsPerSecond/100));
      if (dock.dataset.pace!==String(pace)) dock.dataset.pace=String(pace);
    }
    const prompt=valid ? inputPrompt(chat,sid) : null;
    if (prompt) {motion='input'; if (activity) activity.wasBlocked=true;}
    else if (activity?.wasBlocked && !toolOverdue) { activity.wasBlocked=false; activity.at=now; if (motion==='amber' || motion==='red') motion='waiting'; }
    const announcement=!valid?'Open a chat in the active profile':motion==='input'?'Needs you':motionLabels[motion];
    const jump=status.querySelector('.ct-prompt-jump');
    jump.hidden=!prompt?.node;
    statusText.hidden=!jump.hidden;
    if (jump.hidden) {if (statusText.textContent!==announcement) statusText.textContent=announcement;}
    else {
      const label=`Needs you · ${prompt.kind}`;
      if (jump.textContent!==label) jump.textContent=label;
    }
    const age=motion==='red' && toolOverdue ? `tool running ${Math.floor(toolOverdue.elapsed/60_000)}m` : motion==='amber' || motion==='red' ? (seconds>=60?`${Math.floor(seconds/60)}m`:`${seconds}s`) : '';
    if (status.dataset.age!==age) status.dataset.age=age;
    status.title=chat?.busy && valid ? 'Turn in progress · based on activity seen by this panel' : '';
    status.firstChild.title=txt((toolOverdue?.call || running)?.name,100);
    if (toolOverdue && motion==='red') status.title=status.firstChild.title || 'Tool running';
    if (dock.dataset.motion!==motion) dock.dataset.motion=motion;

  }
  // Provider-visible reasoning timeline.
  function thoughtsPanel(chat, sid) {
    const flight=currentFlight(chat,sid);
    const streaming=!!flight;
    const part=panels.get('thoughts');
    if (!part.view) {
      part.section.querySelector('.ct-stream-aside')?.remove();
      const bar=el('div','ct-stream-aside');
      const label=el('span','ct-stream-label');
      const jump=button('ct-jump','↓ Latest');
      jump.setAttribute('aria-label','Jump to latest');
      const scroll = el('div','ct-stream');
      scroll.tabIndex=0;
      scroll.setAttribute('role','region'); scroll.setAttribute('aria-label','Provider-visible reasoning');
      const timeline=el('div','ct-timeline');
      scroll.append(timeline);
      const updateJump=()=>{
        const tail=atTail(scroll);
        if (part.view) part.view.follow=tail;
        if (jump.getAttribute('aria-disabled')===String(tail)) return;
        jump.setAttribute('aria-disabled',String(tail));
        jump.tabIndex=tail?-1:0;
        if (tail && document.activeElement===jump) scroll.focus({preventScroll:true});
      };
      const controller=new AbortController();
      scroll.addEventListener('scroll',updateJump,{passive:true,signal:controller.signal});
      jump.addEventListener('click',()=>{scroll.scrollTop=scroll.scrollHeight;updateJump();},{signal:controller.signal});
      bar.append(label,jump); part.section.querySelector('.ct-card-head').insertBefore(bar,part.section.querySelector('.ct-grip')); part.body.replaceChildren(scroll);
      part.section.querySelector('.ct-empty-thoughts')?.remove();
      scroll.append(el('p','ct-empty-thoughts'));
      part.view={label,scroll,timeline,controller,updateJump,blocks:new Map(),turn:null,steers:[],seen:new WeakSet()};
    }
    const v=part.view, turn=streaming?chat.activeStreamId:null;
    const follow=(v.follow!==false) || (!!turn && turn!==v.turn);
    v.follow=follow;
    if (turn!==v.turn) {v.steers=[];v.seen=new WeakSet();v.started=Date.now();v.turn=turn;}
    const messages=streaming && Array.isArray(flight.messages) ? flight.messages : (chat.messages || []);
    const prompt=m=>txt(typeof m.content==='string'?m.content:Array.isArray(m.content)?m.content.filter(b=>b.type==='text').map(b=>b.text).join(' '):'',500).replace(/\s+/g,' ').slice(0,140);
    const rows=[];
    const first=Math.max(0,messages.length-100);
    let ask='', step=0, group=-1, emitted=false;
    const emit=()=>{if (!emitted && ask) {rows.push({id:`u${group}`,ask});emitted=true;}};
    for (let i=first;i<messages.length;i++) {
      const m=messages[i];
      if (m?.role==='user') {ask=prompt(m);step=0;group=i;emitted=false;continue;}
      if (m?.role!=='assistant' || m._live || typeof m.reasoning!=='string' || !m.reasoning) continue;
      emit(); rows.push({id:`a${i}`,text:m.reasoning,step:++step,at:stamp(m)});
    }
    if (streaming) {
      emit();
      const steer=core.steer();
      if (steer && !v.seen.has(steer)) {
        v.seen.add(steer);const copy=steer.cloneNode(true); copy.querySelector('.steer-badge')?.remove();
        const text=prompt({content:copy.textContent});
        if (text && v.steers.length<24) v.steers.push({text,offset:(flight.lastReasoningText||'').length,at:Date.now()});
      }
      const liveText=typeof flight.lastReasoningText==='string'?flight.lastReasoningText:'';
      const blocks=step+1;
      let cursor=0;
      for (const [i,item] of v.steers.entries()) {
        if (item.offset>cursor) rows.push({id:`pre${i}`,text:liveText.slice(cursor,item.offset),step:blocks,at:v.started});
        rows.push({id:`steer${i}`,ask:item.text}); cursor=Math.min(item.offset,liveText.length);
      }
      if (liveText.length>cursor) rows.push({id:'live',text:liveText.slice(cursor),step:blocks,at:v.steers.at(-1)?.at || v.started,live:true});
    }
    if (first) rows.unshift({id:'older',notice:'Earlier steps are available in the main chat when Core exposes them.'});
    const existing=new Set(rows.map(row=>row.id));
    for (const [id,node] of v.blocks) if (!existing.has(id)) {node.remove();v.blocks.delete(id);}
    for (const [index,r] of rows.entries()) {
      let node=v.blocks.get(r.id);
      if (!node) {node=el('div',r.ask?'ct-you':'ct-thought-block'); v.blocks.set(r.id,node);}
      if (v.timeline.children[index]!==node) v.timeline.insertBefore(node,v.timeline.children[index]);
      if (r.notice) { if (node.textContent!==r.notice) node.textContent=r.notice; continue; }
      if (r.ask) {const line=`You: ${r.ask}`;if (node.textContent!==line) {node.textContent=line;node.title=line;}continue;}
      if (!node.firstChild) node.append(el('div','ct-thought-meta'),el('div',r.live?'ct-stream-text':'ct-thought-text'));
      const [meta,prose]=node.children;
      const title=`${r.at?clockFace.format(r.at):'—'} · step ${r.step}`;
      if (meta.textContent!==title) {
        meta.textContent=title;
        if (r.live) { const dot=el('span','ct-step-dot');dot.setAttribute('aria-hidden','true');meta.prepend(dot); }
      }
      if (prose._ctText!==r.text) {
        if (r.live) highlightLive(prose,r.text);
        else { highlight(prose,r.text); prose._ctText=r.text; }
      }
    }
    const title=part.section.querySelector('.ct-card-title');
    const heading=chat.busy?'Thinking':'Thoughts';
    if (title.textContent!==heading) title.textContent=heading;
    const caption=motion==='flowing' && rows.some(row=>row.live)?'Live':'';
    if (v.label.textContent!==caption) v.label.textContent=caption;
    const empty=v.scroll.querySelector('.ct-empty-thoughts');
    const placeholder=chat.busy?'Waiting for provider-visible reasoning…':'No reasoning reported';
    empty.hidden=rows.some(row=>!row.ask);
    if (empty.textContent!==placeholder) empty.textContent=placeholder;
    if (follow && v.scroll.clientHeight && v.scroll.scrollHeight-v.scroll.clientHeight-v.scroll.scrollTop>1) v.scroll.scrollTop=v.scroll.scrollHeight;
    v.updateJump();
  }
  const stamp = m => {
    const t = m?._ts ?? m?.timestamp;
    return numeric(t) ? (t<1e12?t*1000:t) : (Date.parse(t)||0);
  };
  let streamWatch, bgWatch, observations;
  function watchTelemetry(chat,sid,identity) {
    const stream=core.stream(sid);
    const turn=chat?.activeStreamId || '';
    if (!observations || observations.identity!==identity) observations={identity,turn,alerts:[],bgKeys:new Set()};
    if (turn!==observations.turn) {
      Object.assign(observations,{turn,alerts:[],todos:null,todosAt:0,bgAt:0});
      if (turn) observations.terminal=null;
    }
    if (streamWatch?.source!==stream?.source) Object.assign(observations,{todos:null,todosAt:0});
    function attach(previous,source,isTurn) {
      const signature=isTurn?JSON.stringify([identity,turn,stream?.streamId]):JSON.stringify([identity,turn]);
      if (previous && previous.source===source && previous.signature===signature) return previous;
      previous?.controller.abort();
      if (!identity || !source?.addEventListener) return null;
      const controller=new AbortController();
      for (const kind of isTurn?['warning','apperror','error','todo_state','bg_task_complete']:['bg_task_complete']) source.addEventListener(kind,event=>{
        const current=state();
        if (monitorIdentity(current)!==identity || observations?.identity!==identity) return;
        if (!opened || document.hidden || controller.signal.aborted) return;
        if (isTurn && (current.activeStreamId!==stream.streamId || core.stream(sid)?.source!==source)) return;
        if (!isTurn && (core.backgroundStream(sid)!==source || (current.activeStreamId || '')!==turn)) return;
        if (typeof event.data==='string' && event.data.length>65_536) return;
        let data;
        try {data=JSON.parse(event.data||'{}');} catch {return;}
        if (!data || (data.session_id && data.session_id!==sid)) return;
        if (kind==='todo_state') {
          const ts=Number(data.ts)||0;
          const snapshot=planSnapshot(current,sid);
          if (!Array.isArray(data.todos) || ts<Math.max(observations.todosAt||0,snapshot.ts)) return;
          observations.todos=data.todos.slice(0,100).map(x=>({content:txt(x?.content,400),status:txt(x?.status,24)})); observations.todosAt=ts;
        } else if (kind==='bg_task_complete') {
          if (!data.event_id || observations.bgKeys.has(data.event_id)) return;
          observations.bgKeys.add(data.event_id);
          if (observations.bgKeys.size>64) observations.bgKeys.delete(observations.bgKeys.values().next().value);
          observations.bgAt=Date.now();
        } else if (kind!=='error' || event.data) {
          const msg=txt(data.message||data.error||data.detail,240) || (kind==='warning'?'Warning':'Stream error');
          if (event.lastEventId && observations.alerts.some(a=>a.id===event.lastEventId)) return;
          observations.alerts.push({id:event.lastEventId||'',msg,red:kind!=='warning'});
          if (observations.alerts.length>32) observations.alerts.shift();
        }
      },{signal:controller.signal});
      return {source,signature,controller,turn};
    }
    streamWatch=attach(streamWatch,stream?.source,true);
    bgWatch=attach(bgWatch,core.backgroundStream(sid),false);
  }
  function planSnapshot(chat,sid) {
    const flight=currentFlight(chat,sid);
    const meta=Number(chat.todoStateMeta?.ts)||0;
    const flightAt=Number(flight?.todoStateMeta?.ts)||0;
    return Array.isArray(flight?.todos) && (flightAt>=meta || !Array.isArray(chat.todos))
      ? {items:flight.todos,ts:flightAt} : {items:chat.todos,ts:meta};
  }
  function planPanel(chat,sid) {
    const snapshot=planSnapshot(chat,sid);
    const plan=observations.todos && (!snapshot.ts || observations.todosAt>snapshot.ts) ? observations.todos : snapshot.items;
    const items=(Array.isArray(plan)?plan:[]).slice(0,100).filter(x=>txt(x?.content)).map(x=>({content:txt(x.content,400),status:txt(x.status,24)}));
    const part=panels.get('plan');
    part.section.hidden=!items.length;
    if (!items.length) { if (part.sig) part.body.replaceChildren(); part.sig=''; return; }
    const done=items.filter(x=>x.status==='completed').length;
    const current=items.find(x=>x.status==='in_progress') || items.find(x=>x.status==='pending');
    panelData('plan',JSON.stringify(items),()=>{
      const meter=gauge('Plan completed',100*done/items.length); meter.classList.add('ct-segmented');
      const track=el('div','ct-plan-track'); track.append(el('span','ct-value',`${done}/${items.length}`),meter);
      const summary=note(txt(current?.content,400)||'Plan complete'); summary.classList.add('ct-plan-current');
      const line=el('div','ct-plan-line'); line.tabIndex=0; line.dataset.ctFocus='plan'; line.title=items.map(x=>`${x.status==='completed'?'Done':x.status==='in_progress'?'Current':'Pending'} · ${txt(x.content)}`).join('\n');
      line.append(el('span','ct-label','PLAN'),track,summary); return [line];
    });
  }
  // Reconcile settings, route and cards in a single scheduled pass.
  function tick() {
    const before=document.activeElement;
    const inside=dock?.contains(before);
    const header=inside ? before.closest('.ct-card')?.querySelector('.ct-fold') : null;
    reconcile();
    if (inside && (document.activeElement===document.body || document.activeElement===before && (!before.isConnected || !before.getClientRects().length || before.disabled))) {
      const safe=opened && header?.getClientRects().length ? header : opened ? closeButton : core.composerInput();
      safe?.focus({preventScroll:true});
    }
  }
  function reconcile() {
    if (signal.aborted || document.hidden) return;
    if (opened) verifyAvailable();
    active = ext.settings.values;
    const enabled = Object.keys(parts).some(id => active[id] === true);
    const anchor=core.composer();
    const main = core.surface(anchor);
    if (!enabled || !main) {
      releasePromptFocus?.();
      closePanel(false);
      launch?.remove();
      return;
    }
    if (!launch) {
      launch = button('ct-launch','Tower');
      launch.id = 'ct-launch';
      launch.setAttribute('aria-label','Tower — Control Tower');
      launch.setAttribute('aria-controls','ct-panel');
      launch.setAttribute('aria-expanded','false');
      launch.addEventListener('keydown',event=>{
        containActivation(event);
        if (opened && event.key==='Escape' && !event.isComposing && !event.defaultPrevented) {
          event.preventDefault(); event.stopPropagation(); closePanel();
        }
      },{signal});
      launch.addEventListener('keyup',containActivation,{signal});
      launch.addEventListener('click', () => {
        const host = core.surface(launch);
        if (host) launchPanel(host);
      },{signal});
    }
    if (launch.nextElementSibling !== anchor) anchor.before(launch);
    if (!core.visibleChat(anchor)) { releasePromptFocus?.(); closePanel(false); return; }
    if (!opened) return;
    mount(main);
    const chat = state();
    const session = chat?.session;
    const scope = profileIn(chat?.activeProfile,chat);
    const sid = txt(session?.session_id);
    const identity = monitorIdentity(chat);
    const valid = !!identity;
    if (identity !== key) { resetData(); key = identity; }
    watchTelemetry(chat,sid,identity);
    const route = JSON.stringify([key,txt(session?.model),txt(session?.model_provider)]);
    if (route !== modelKey) { clearRequest('quota'); for (const name of subscriptions) clearRequest(`quota:${name}`); modelKey = route; }
    if (active.thoughts !== true) focus = false;
    focusButton.hidden = active.thoughts !== true;
    focusButton.setAttribute('aria-pressed',String(focus));
    dock.classList.toggle('ct-focused',focus);
    updateTurn(chat,sid,valid);
    for (const [id,p] of panels) {
      const hidden = !valid || active[id] !== true || (focus && id !== 'thoughts' && id !== 'plan');
      if (id!=='thoughts' && id!=='plan' && p.section.hidden!==hidden) p.section.hidden=hidden;
      if (id==='thoughts' && p.body.hidden!==hidden) p.body.hidden=hidden;
      if (hidden && (p.sig || p.view)) { p.sig = ''; p.view?.controller?.abort(); p.view = null; p.body.replaceChildren(); p.section.querySelector('.ct-stream-aside')?.remove(); }
      if (hidden) {
        clearRequest(id);
        if (id === 'quota') for (const name of subscriptions) clearRequest(`quota:${name}`);
      }
    }
    modelCard.hidden = !valid || focus || !['model','spend','quota'].some(id=>active[id]===true);
    dock.dataset.accent = active.accent || 'green';
    const statusHost=modelCard.hidden?statusCard:modelHead;
    if (status.parentNode!==statusHost) statusHost.insertBefore(status,statusHost.querySelector('.ct-grip'));
    statusCard.hidden=!modelCard.hidden;
    const order = cardOrder();
    dock.classList.toggle('ct-has-stream',valid && active.thoughts===true);
    for (const [index,id] of order.entries()) {
      const card=cards.get(id);
      if (body.children[index]!==card) {
        const focused=card.contains(document.activeElement)?document.activeElement:null;
        body.insertBefore(card,body.children[index]);
        if (focused) focused.focus({preventScroll:true});
      }
      const folded=ext.storage.get(`folded:${id}`,false) && !(id==='thoughts' && focus);
      card.dataset.folded=String(folded);
      card.querySelector('.ct-fold').setAttribute('aria-expanded',String(!folded));
    }
    const plan=panels.get('plan').section, thoughts=panels.get('thoughts').section;
    if (valid && active.plan===true) planPanel(chat,sid); else plan.hidden=true;
    thoughts.hidden=!valid || (active.thoughts!==true && plan.hidden);
    if (!valid) return;
    const show = id => id==='thoughts' ? active.thoughts===true : !panels.get(id).section.hidden;
    if (modelCard.dataset.folded==='true') { clearRequest('quota'); for (const name of subscriptions) clearRequest(`quota:${name}`); }
    const last = show('thoughts') || show('model') ? latestMessage(chat) : {};
    // Keep the latest completed turn metrics visible while Core is working.
    const measured = chat.busy ? (chat.messages?.findLast(m=>m?.role==='assistant' && !m._live && (m._turnUsage || m._turnDuration)) || last) : last;
    const usage = {...session,...chat.lastUsage};
    if (show('model')) modelPanel(chat,session,usage,measured);
    if (modelCard.dataset.folded!=='true') {
      if (show('quota')) quotaPanel(session,route);
      if (show('spend')) spendPanel(usage);
    }
    if (show('agents')) agentsPanel(sid,scope);
    if (show('thoughts')) thoughtsPanel(chat,sid,last);
    const entries=observations.terminal ? [...observations.alerts.filter(item=>!item.red),observations.terminal] : observations.alerts;
    alerts.hidden=!entries.length;
    const alertText=entries.length ? String(entries.length) : '';
    if (alerts.textContent!==alertText) alerts.textContent=alertText;
    alerts.title=entries.map(x=>x.msg).join('\n');
    alerts.tabIndex=entries.length?0:-1;
    alerts.dataset.signal=entries.some(x=>x.red)?'red':entries.length?'amber':'';
    const count=core.backgroundCount();
    const recent=Date.now()-(observations.bgAt||0)<1500;
    const bgText=`bg ${count}`;
    bg.hidden=!count && !recent;
    if (bg.textContent!==bgText) bg.textContent=bgText;
    bg.dataset.running=String(count>0); bg.dataset.complete=String(recent);
    bg.title='Background jobs observed by this WebUI tab';
    const signalOf=(root)=>root.querySelector('[data-signal="red"]:not([hidden])')?'red':root.querySelector('[data-signal="amber"]')?'amber':root.querySelector('[data-signal="green"]')?'green':'idle';
    for (const id of order) {
      const card=cards.get(id);
      if (card.hidden) continue;
      let signal='idle';
      if (id==='model') signal=signalOf(card);
      if (id==='thoughts') signal=motion;
      if (id==='agents') signal=card.querySelector('.ct-agent[data-state="Streaming"]')?'green':'idle';
      const lamp=card.querySelector('.ct-card-lamp');
      if (lamp.dataset.level!==signal) {
        lamp.dataset.level=signal;
        lamp.setAttribute('aria-label',({red:'Alert',amber:'Caution',green:'Active',input:'Needs input',idle:'Idle'})[signal] || motionLabels[signal]);
      }
    }
  }
  let timer=0, frame=0;
  const lifecycle=new AbortController();
  const {signal}=lifecycle;
  let statusDue=0, checking=null;
  function verifyAvailable(force=false) {
    if (signal.aborted) return Promise.resolve(false);
    if (checking) return checking;
    const now=performance.now();
    if (!force && now<statusDue) return Promise.resolve(false);
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    signal.addEventListener('abort',cancel,{once:true});
    const timeout=setTimeout(cancel,3000);
    statusDue=now+4000;
    checking=fetch(core.routes.status,{credentials:'same-origin',redirect:'error',cache:'no-store',signal:controller.signal})
      .then(r=>r.ok?r.json():null).then(data=>{
        if (signal.aborted || !Array.isArray(data?.extensions)) return false;
        const entry=data.extensions.find(row=>row?.id==='control-tower');
        if (!entry || entry.effective_enabled===false) { dispose(true); return false; }
        return entry.effective_enabled===true;
      }).catch(()=>false).finally(()=>{
        clearTimeout(timeout);signal.removeEventListener('abort',cancel);checking=null;
      });
    return checking;
  }
  function render() {
    frame=0; tick();
    // This Core has no same-tab preference event or complete telemetry snapshot event.
    if (opened) queue(motion==='flowing' ? 450 : 300);
  }
  function queue(delay=0) {
    if (timer && !delay) { clearTimeout(timer); timer=0; }
    if (timer || frame || signal.aborted || document.hidden) return;
    timer=setTimeout(()=>{
      timer=0;
      if (opened && motion==='flowing') frame=requestAnimationFrame(render);
      else render();
    },delay);
  }
  const wake=()=>queue();
  document.addEventListener('visibilitychange', () => {
    if (dock) dock.dataset.suspended=String(document.hidden);
    if (document.hidden) {
      clearTimeout(timer); cancelAnimationFrame(frame); timer=frame=0;
      for (const part of requests.keys()) clearRequest(part);
      if (observations) Object.assign(observations,{todos:null,todosAt:0});
    } else wake();
  },{signal});
  const unsubscribe=core.subscribe((type,event)=>{
    const chat=state(), identity=monitorIdentity(chat);
    if (!opened || !identity || chat.session.session_id!==event.sessionId) return;
    if (type==='turn:start' && event.streamId && chat.activeStreamId===event.streamId) {
      // Capture the native start before the first stream event can settle it.
      if (observations?.identity!==identity) observations={identity,turn:'',alerts:[],bgKeys:new Set()};
      if (observations.turn!==event.streamId) {
        Object.assign(observations,{turn:event.streamId,alerts:[],todos:null,todosAt:0,bgAt:0,terminal:null});
      }
    }
    if (type==='turn:error' && observations?.identity===identity && event.streamId &&
        (chat.activeStreamId || observations.turn)===event.streamId) {
      // Native settlement can remove LIVE_STREAMS and clear the active ID before
      // dispatch. Never accept a different turn or a still-present replacement.
      const live=core.stream(event.sessionId);
      if (!live || (live.streamId===event.streamId && (!streamWatch || streamWatch.turn!==event.streamId || live.source===streamWatch.source))) {
        observations.terminal={red:true,msg:'Turn failed · see chat for details'};
      }
    }
    const agents = requests.get('agents');
    if (agents) agents.due = 0;
    wake();
  });
  narrow.addEventListener('change',wake,{signal});
  // Core's own controls can replace the composer or save same-tab settings.
  for (const event of ['storage','online','offline','focus','pageshow']) window.addEventListener(event,wake,{signal});
  const wakeFromControl=event=>{ if (!dock?.contains(event.target)) wake(); };
  for (const event of ['click','change','input','keydown']) document.addEventListener(event,wakeFromControl,{signal});
  const mainHost=core.mountPoint();
  const coreObserver=new MutationObserver(()=>{
    // Some browsers omit blur when the focused node is removed.
    if (focusedJumpTarget && !focusedJumpTarget.isConnected) releasePromptFocus?.();
    wake();
  });
  if (mainHost) coreObserver.observe(mainHost,{childList:true,subtree:true});
  function dispose(restore=false) {
    if (signal.aborted) return;
    releasePromptFocus?.();
    const restoreFocus=restore && (dock?.contains(document.activeElement) || launch===document.activeElement);
    clearTimeout(timer); cancelAnimationFrame(frame); timer=frame=0;
    closePanel(false);
    lifecycle.abort(); coreObserver.disconnect();
    for (const off of unsubscribe) if (typeof off==='function') off();
    launch?.remove(); phone?.remove();
    if (restoreFocus) core.composerInput()?.focus({preventScroll:true});
  }
  window.addEventListener('pagehide',event=>{
    if (!event.persisted) { dispose(); return; }
    clearTimeout(timer); cancelAnimationFrame(frame); timer=frame=0;
    closePanel(false);
  },{signal});
  wake();
})();
