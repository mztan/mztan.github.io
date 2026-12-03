'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const {environment}=require('./harness.js'),{attach}=require('./files-form-fixture.js'),paths=require('../path-results.js'),sdk=require('../transport.js'),menu=require('../menu-tasks.js');
const {rows}=require('./menu-intent.test.js');
const oldModule={module:{exports:{}}};vm.runInNewContext(execFileSync('git',['show','8e68fad53362b9f3854d76b76f737a03cdaab708:surface-inputs/path-results.js'],{encoding:'utf8'}),oldModule);const legacyPaths=oldModule.module.exports;
function setup(){const e=environment(),m=new Map();e.win.location.pathname="/surface-inputs/touchpad/menu.html";e.win.localStorage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};attach(e.win,e.requests);e.port.capabilityBehavior='manual';e.load('transport.js');e.ready();e.port.receive({version:1,type:'capabilities',id:e.port.controls.at(-1).id,supported_versions:[1,2],message_types:sdk.contract.message_types,intent_contract_version:1,touchpad_metric_families:[...sdk.contract.touchpad_metric_families,'menu'],limits:{...sdk.contract.limits,menu_details_utf8_bytes:2048}});return {...e,m,api:paths.create(e.win,'stp_cascading_menu')};}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function flow(e,run){e.win.SurfaceInputsDogfood={isGuided:()=>true,active:()=>true,context:()=>run.id,participant:()=>run.participant_label,phase:()=> 'feedback',completeWithoutFeedback(){},registerCompletionGate(){},feedbackDone(){}};}
test('new task config is immutable [3,5,5], while the default model and original SDK fixture stay two-path',()=>{
 assert.deepEqual(menu.MENU_TASK_DEPTHS,[3,5,5]);assert(Object.isFrozen(menu.MENU_TASK_DEPTHS));assert.deepEqual(new menu.MenuTrials().depths,[3,5]);
 const given=[3,5,5],model=new menu.MenuTrials(undefined,given);given[2]=3;assert.deepEqual(model.depths,[3,5,5]);assert(Object.isFrozen(model.depths));
 for(const bad of [[],[1,5],[3,6],[3,4.5],null,'3,5,5'])assert.throws(()=>new menu.MenuTrials(undefined,bad),/Invalid/);
 const fixture=require('./generate-menu-fixtures.js').menuFixtures();assert.deepEqual(fixture,require('./fixtures/native-menu-messages-v2.json'));
});
test('new completions require exactly three independently indexed rows in [3,5,5] order',()=>{
 const current=rows();assert.deepEqual(current.map(row=>row.metrics.stp_menu_depth),[3,5,5]);assert.deepEqual(current.map(row=>[row.index,row.count]),[[0,3],[1,3],[2,3]]);
 const corruptions=[rows(menu.MENU_LEGACY_DEPTHS),current.slice(0,2),current.map((row,i)=>i===2?{...row,index:1}:row),current.map((row,i)=>i===2?{...row,count:2}:row),current.map((row,i)=>i===2?{...row,metrics:{...row.metrics,stp_menu_depth:3}}:row),current.map((row,i)=>i===1?{...row,attributes:{stp_target_kind:'file_drag'}}:row),current.map((row,i)=>i===1?{...row,status:'abandoned'}:row)];
 for(const bad of corruptions){const e=setup();e.api.canBegin('fixture_label');assert.throws(()=>e.api.complete('stp_cascading_menu',bad),/three prescribed/);assert.equal(e.api.current(),null);assert.equal(e.requests.length,0);assert.equal(e.port.sent.filter(m=>m.type!=='ready').length,0);}
});
test('legacy two-path dual-route feedback reload retries five original payloads, never synthesizing path three',async()=>{
 const e=setup(),original=legacyPaths.create(e.win,'stp_cascading_menu');original.canBegin('fixture_label');original.complete('stp_cascading_menu',rows(menu.MENU_LEGACY_DEPTHS));original.rate(4,'legacy');await settle();const saved=JSON.parse(JSON.stringify(original.current())),initial=e.port.sent.filter(m=>m.type!=='ready');assert.equal(initial.length,5);
 const f=setup();f.win.localStorage=e.win.localStorage;flow(f,saved);const restored=paths.create(f.win,'stp_cascading_menu');assert(restored.restoreGuided());assert.equal(f.requests.length,0);assert.equal(f.port.sent.filter(m=>m.type!=='ready').length,0);restored.complete('stp_cascading_menu',saved.targets);assert.equal(f.requests.length,0);assert.equal(f.port.sent.filter(m=>m.type!=='ready').length,0);
 restored.retry();assert.deepEqual(f.port.sent.filter(m=>m.type!=='ready'),initial);assert.equal(restored.current().targets.length,2);assert.deepEqual(restored.current().native_payloads,saved.native_payloads);assert.equal(f.requests.length,0);assert.throws(()=>restored.complete('stp_cascading_menu',rows()),/immutable/);
});
test('legacy two-path pending rating works through complete(old rows) then rate with only original feedback delivery',async()=>{
 for(const snapshots of [true,false]){
  const e=setup(),original=legacyPaths.create(e.win,'stp_cascading_menu');original.canBegin('fixture_label');original.complete('stp_cascading_menu',rows(menu.MENU_LEGACY_DEPTHS));await settle();const saved=JSON.parse(JSON.stringify(original.current()));Object.keys(saved.native).forEach(id=>{saved.native[id]='accepted';});if(!snapshots){delete saved.menu_intent_required;delete saved.native_payloads;}
  e.win.localStorage.setItem(paths.profiles.stp_cascading_menu.key.replace('surface-inputs-dev-','surface-inputs-'),JSON.stringify([saved]));const f=setup();f.win.localStorage=e.win.localStorage;flow(f,saved);const restored=paths.create(f.win,'stp_cascading_menu');assert(restored.restoreGuided());restored.complete('stp_cascading_menu',saved.targets);restored.rate(3,'retained rating');await settle();
  const sent=f.port.sent.filter(m=>m.type!=='ready');assert.equal(sent.length,1);assert.equal(sent[0].event_name,'feedback_submitted');assert.equal(sent[0].id,saved.id+'_feedback');assert.equal(f.requests.length,1);assert.equal(restored.current().targets.length,2);assert.deepEqual(restored.current().targets,saved.targets);assert.equal(restored.current().menu_intent_required,saved.menu_intent_required);
 }
});
test('restoration rejects malformed count/index/depth profiles, preserving their stored bytes',()=>{
 for(const targets of [[],rows().slice(0,2),rows(menu.MENU_LEGACY_DEPTHS).map((row,i)=>i?{...row,index:0}:row),rows(menu.MENU_LEGACY_DEPTHS).map((row,i)=>i?{...row,metrics:{...row.metrics,stp_menu_depth:4}}:row)]){
  const e=setup(),saved={id:'old_profile_fixture',task:'stp_cascading_menu',participant_label:'fixture_label',targets,native:{},forms:{}};const text=JSON.stringify([saved]);e.win.localStorage.setItem(paths.profiles.stp_cascading_menu.key.replace('surface-inputs-dev-','surface-inputs-'),text);flow(e,saved);assert.equal(e.api.restoreGuided(),false);assert.equal(e.api.current(),null);assert.equal(e.win.localStorage.getItem(paths.profiles.stp_cascading_menu.key.replace('surface-inputs-dev-','surface-inputs-')),text);
 }
});
test('missing or cached-old Menu module fails Menu cleanly but does not disable Files',()=>{
 for(const api of [undefined,{MenuTrials:menu.MenuTrials}]){
  const m={module:{exports:{}},require:()=>api};vm.runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'../path-results.js'),'utf8'),m);const e=setup();assert.throws(()=>m.module.exports.create(e.win,'stp_cascading_menu'),/profile is unavailable/);assert.doesNotThrow(()=>m.module.exports.create(e.win,'stp_file_drag').canBegin('fixture_label'));
 }
});
