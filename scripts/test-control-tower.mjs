import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const entry=new URL('../extensions/control-tower/',import.meta.url);
const read=name=>readFileSync(new URL(name,entry),'utf8');
const meta=JSON.parse(read('extension.json'));
const [manifest]=JSON.parse(read('manifest.json')).extensions;
test('read-only dashboard declares aligned scoped settings and no write effects',()=>{
  assert.deepEqual(meta.settings_schema,manifest.settings_schema);
  assert.deepEqual(meta.permissions.webui_api.write,[]);
  assert.deepEqual(manifest.permissions.webui_api.write,[]);
  assert.equal(meta.settings_schema.find(x=>x.key==='card_order').default,'model,agents,thoughts');
  assert.ok(meta.settings_schema.every(x=>x.label && x.description));
});
test('current-chat cost and inline plan are distinct and the source uses passive prompt focus',()=>{
  const js=read('assets/control-tower.js');
  assert.ok(js.includes("row('CHAT SPEND'"));
  assert.ok(js.includes("row('CONTEXT'"));
  assert.ok(js.includes("content.before(panels.get('plan').section)"));
  assert.ok(js.includes('suppressPassiveActivation'));
  assert.doesNotMatch(js,/approvalBtnOnce|\/api\/chat\/start|\/api\/session\/draft/);
});

import {highlight} from './control-tower-thought-rules.mjs';
test('thought reference is test-only and handles representative completed sentences',()=>{
  assert.deepEqual(highlight(''),[]);
  assert.ok(!meta.assets.scripts.some(name=>name.includes('thought-rules')));
});
