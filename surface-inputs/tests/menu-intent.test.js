'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{environment}=require('./harness.js'),sdk=require('../transport.js'),paths=require('../path-results.js');
const fields=Object.fromEntries(require('../files-forms.js').fields.map((key,index)=>[key,'entry.'+(index+1)]));
function attach(win,requests){Object.assign(win,{SurfaceInputsFilesForms:require('../files-forms.js'),SurfaceInputsFilesFormsConfig:{version:1,enabled:true,fieldsVerified:true,endpoint:'https://docs.google.com/forms/d/e/1FAIpQLprodFixture/formResponse',fields},URLSearchParams,AbortController,fetch:async(url,options)=>{requests.push({url,options});return{type:'opaque',status:0,ok:false};}});}
function resultKey(task){return paths.profiles[task].key.replace('surface-inputs-dev-','surface-inputs-');}

const {MenuTrials,MENU_PATH}=require('../menu-tasks.js'),{MenuHorizontalTravel}=require('../menu-horizontal-metrics.js');
function setup(menu=true,bound=2048){const e=environment(),m=new Map();e.win.location.pathname='/surface-inputs/touchpad/menu.html';e.win.localStorage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};attach(e.win,e.requests);e.port.capabilityBehavior='manual';e.load('transport.js');e.ready();const caps={version:1,type:'capabilities',id:e.port.controls.at(-1).id,supported_versions:[1,2],message_types:sdk.contract.message_types,intent_contract_version:1,touchpad_metric_families:[...sdk.contract.touchpad_metric_families,...(menu?['menu']:[])],limits:{...sdk.contract.limits,...(bound===null?{}:{menu_details_utf8_bytes:bound})}};e.port.receive(caps);return{...e,m,caps,api:paths.create(e.win,'stp_cascading_menu')};}
function rows(){const s=new MenuTrials(),out=[];for(let i=0;i<2;i++){const at=i*1000,h=new MenuHorizontalTravel(1000,s.depth);s.open(at);h.sample(100,at,2);h.sample(300,at+1,2);h.visibility(s.depth);h.sample((s.depth-.5)*200,at+2,s.depth);for(let l=0;l<s.depth-1;l++)s.hover(l,MENU_PATH[l],at+10+l);s.select(s.depth-1,MENU_PATH[s.depth-1],at+20);out.push({...s.results.at(-1),metrics:{...s.results.at(-1).metrics,...h.metrics()}});s.next();}return out;}
const settle=()=>new Promise(r=>setImmediate(r));
const wire=(details='{"details_version":1,target:{}}')=>({version:2,type:'touchpad',id:'menu-intent',task_id:'stp_cascading_menu',metric_family:'menu',elapsed_ms:123,details});
test('actual PROD SDK: Menu capability is optional: old v2 survives unchanged, bounded feature helper is conservative',()=>{
 for(const [family,bound,expected]of [[false,2048,false],[true,null,false],[true,2047,false],[true,2048,true],[true,4096,true]]){const e=setup(family,bound);assert.equal(e.win.SurfaceInputsTransport.getCapabilityState(),'v2');assert.equal(e.win.SurfaceInputsTransport.supportsMenuIntent(),expected);}
 assert.deepEqual(sdk.contract.touchpad_metric_families,['cursor_movement','clicks','drag','scrolling','zooming']);assert.equal(sdk.metrics.menu,undefined);assert.equal(sdk.contract.optional_limits.menu_details_utf8_bytes,2048);
});
test('preflight reserves four new-host or two old-host target slots and never changes a frozen route',()=>{
 for(const [cap,count]of [[true,4],[false,2]]){
  const e=setup(cap),seen=[],original=e.win.SurfaceInputsTransport.canQueue;
  e.win.SurfaceInputsTransport.canQueue=n=>{seen.push(n);return original(n);};e.api.canBegin('fixture_label');assert.equal(seen[0],count);
 }
 const e=setup();e.api.canBegin('fixture_label');e.win.SurfaceInputsTransport.supportsMenuIntent=()=>false;assert.throws(()=>e.api.canBegin('fixture_label'),/retained Menu intent route/);
});

test('Menu uses strict serialized JSON only, no typed cross-family keys or native identity aliases',()=>{
 const valid=wire(JSON.stringify({details_version:1,target:{metrics:{score:0,unavailable:null},index:0,count:2,status:'completed'}}));assert.equal(sdk.validate(valid),valid);
 assert.doesNotThrow(()=>sdk.validate({...valid,task_id:'future.menu.task'}));
 assert.doesNotThrow(()=>sdk.validate({...valid,details:'{"details_version":1,"array":[null,1e308,-1e308]}'}));
 for(const details of ['"double serialized"','[1,2]','{"details_version":0}','{"details_version":1,"details_version":1}','{"details_version":1,"x":NaN}','{"details_version":1} trailing','{"details_version":1,"x":1e999}',JSON.stringify({details_version:1,x:'é'.repeat(1024)}),JSON.stringify({details_version:1,x:[{User_ID:'not allowed'}]}),JSON.stringify({details_version:1,x:{STP_Model_Filename:'not allowed'}}),JSON.stringify({details_version:1,x:{partial_capture:true}}),' {"details_version":1,"array":[1e999]}','{"details_version":1,"array":[-1e999]}'])assert.throws(()=>sdk.validate({...valid,details}));
 assert.throws(()=>sdk.validate({...valid,stp_clicks_total:0}),/Unknown field/);
 for(const key of ['attemptId','ATTEMPT_ID','streamId','partialCapture','observationCount','Model-Flow-ID'])assert.throws(()=>sdk.validate({...valid,details:JSON.stringify({details_version:1,array:[{nested:{[key]:'disallowed'}}]})}),/Forbidden Menu/);
 assert.throws(()=>sdk.validate({...valid,details:{details_version:1}}));assert.throws(()=>sdk.validate({...valid,version:1,activity_id:'touchpad_targeting',task_id:undefined}));
 const e=setup(false);assert.throws(()=>e.win.SurfaceInputsTransport.submitTouchpad(valid),/not advertised/);assert.equal(e.win.SurfaceInputsTransport.pendingCount(),0);
});
test('new host receives two exact paired Menu JSON observations plus Arcade feedback; Form carries enrichment',async()=>{
 const e=setup(),r=rows();e.api.canBegin('fixture_label');e.api.complete('stp_cascading_menu',r);e.api.rate(4,'fixture');await settle();
 const data=e.port.sent.filter(m=>m.type!=='ready');assert.equal(data.length,5);assert.equal(e.api.current().menu_intent_required,true);assert.equal(e.requests.length,2);
 for(const row of r){const a=data.find(m=>m.id.endsWith('_target_'+row.index)&&m.type==='arcade'),t=data.find(m=>m.id.endsWith('_intent_target_'+row.index));assert.equal(t.type,'touchpad');assert.equal(t.metric_family,'menu');assert.equal(t.details,a.details);assert.deepEqual(JSON.parse(t.details),{details_version:1,target:row});assert.deepEqual(Object.keys(t).sort(),['version','type','id','task_id','metric_family','elapsed_ms','details'].sort());}
 const field=fields;assert.deepEqual(JSON.parse(e.requests[0].options.body.get(field.results_json)).targets,r);
});
test('old host route freezes before collection even if capability later adds Menu; no historical backfill',async()=>{
 const e=setup(false);e.api.canBegin('fixture_label');e.win.SurfaceInputsTransport.supportsMenuIntent=()=>true;e.api.complete('stp_cascading_menu',rows());e.api.rate(4,'fixture');await settle();assert.equal(e.api.current().menu_intent_required,false);assert.equal(e.port.sent.filter(m=>m.type!=='ready').length,3);
 const old=e.api.current();delete old.menu_intent_required;delete old.native_payloads;e.m.set(resultKey('stp_cascading_menu'),JSON.stringify([old]));const n=e.port.sent.length;
 e.win.SurfaceInputsDogfood={isGuided:()=>true,active:t=>t==='menu',context:()=>old.id,participant:()=>old.participant_label,phase:()=> 'feedback',registerCompletionGate(){},feedbackDone(){}};
 const restored=paths.create(e.win,'stp_cascading_menu');assert(restored.restoreGuided());assert.equal(e.port.sent.length,n);restored.retry();assert(e.port.sent.slice(n).every(m=>m.type==='arcade'));assert.equal(e.requests.length,2);
});
test('reject only Menu intent and retry exactly that channel without resending accepted Arcade or Forms',async()=>{
 const e=setup();e.api.canBegin('fixture_label');e.api.complete('stp_cascading_menu',rows());e.api.rate(4,'fixture');await settle();const initial=e.port.sent.filter(m=>m.type!=='ready');
 const failed=initial.find(m=>m.type==='touchpad');for(const m of initial)e.port.receive({version:2,id:m.id,status:m===failed?'rejected':'accepted'});
 e.api.retry();await settle();assert.equal(e.port.sent.filter(m=>m.type!=='ready').length,6);assert.deepEqual(e.port.sent.at(-1),failed);assert.equal(e.requests.length,2);assert.equal(e.win.SurfaceInputsTransport.pendingCount(),1);
 e.port.receive({version:2,id:failed.id,status:'accepted'});assert(Object.values(e.api.current().native).every(s=>s==='accepted'));
});
test('historical Menu and Files can finish pending feedback without introducing routes or replaying results',async()=>{
 for(const task of ['stp_cascading_menu','stp_file_drag']){
  const e=setup(false),original=paths.create(e.win,task);
  let targets=rows();
  if(task==='stp_file_drag'){
   const {FileDragTrials}=require('../path-tasks.js'),model=new FileDragTrials();model.geometry(1000,420,1,8);
   for(let i=0;i<3;i++){const t=i*1000;model.begin(t);model.scroll(model.spec.fileIndex*model.rowHeight-model.listRect.height/2-model.offset,t+10);const x=model.listRect.centerX,y=model.spec.fileIndex*model.rowHeight-model.offset+model.rowHeight/2,f=model.folderRects[model.spec.folderIndex];model.pressAt(x,y,t+100,true);model.move(f.centerX,f.centerY,t+120);model.release(f.centerX,f.centerY,t+150);model.next();}
   targets=model.targetResults(4000);
  }
  original.canBegin('fixture_label');original.complete(task,targets);await settle();
  const saved=original.current();delete saved.menu_intent_required;delete saved.native_payloads;
  Object.keys(saved.native).forEach(id=>{saved.native[id]='accepted';});e.m.set(resultKey(task),JSON.stringify([saved]));
  const f=setup();f.win.localStorage=e.win.localStorage;f.win.SurfaceInputsDogfood={isGuided:()=>true,active:t=>t===paths.profiles[task].stage,context:()=>saved.id,participant:()=>saved.participant_label,phase:()=> 'feedback',registerCompletionGate(){},feedbackDone(){}};
  const recovered=paths.create(f.win,task);assert(recovered.restoreGuided());recovered.rate(4,'old pending feedback');await settle();
  const messages=f.port.sent.filter(m=>m.type!=='ready');assert.equal(messages.length,1);assert.equal(messages[0].type,'arcade');assert.equal(messages[0].event_name,'feedback_submitted');assert.equal(f.requests.length,1);assert.equal(f.requests[0].options.body.get(fields.submission_type),'feedback');assert.equal(recovered.current().menu_intent_required,undefined);assert.equal(recovered.current().native_payloads,undefined);
 }
});

test('persisted route and per-ID payload snapshots cannot be overwritten; receipt-only updates are allowed',()=>{
 const e=setup();e.api.canBegin('fixture_label');e.api.complete('stp_cascading_menu',rows());const original=e.api.current(),store=paths.store(e.win.localStorage,resultKey('stp_cascading_menu'));
 assert.throws(()=>store.put({...original,menu_intent_required:false}),/route is immutable/);
 assert.throws(()=>store.put({...original,native_required:false}),/route is immutable/);
 assert.throws(()=>store.put({...original,participant_label:'other_label'}),/attribution is immutable/);
 const id=Object.keys(original.native_payloads).find(id=>id.includes('_intent_'));
 assert.throws(()=>store.put({...original,native_payloads:{...original.native_payloads,[id]:{...original.native_payloads[id],details:'{"details_version":1}'}}}),/payload is immutable/);
 assert.throws(()=>store.put({...original,native_payloads:{...original.native_payloads,extra:{id:'extra'}}}),/Only.*feedback/);
 assert.doesNotThrow(()=>store.put({...original,native:{...original.native,[id]:'accepted'}}));
 for(const corrupt of [{...original,native_payloads:{}},{...original,native_payloads:{...original.native_payloads,[id]:undefined}},{...original,native_payloads:{...original.native_payloads,[id]:{...original.native_payloads[id],details:'{"details_version":1}'}}}]){
  const f=setup();f.m.set(resultKey('stp_cascading_menu'),JSON.stringify([corrupt]));f.win.SurfaceInputsDogfood={isGuided:()=>true,active:()=>true,context:()=>original.id,participant:()=>original.participant_label,phase:()=> 'feedback',registerCompletionGate(){},feedbackDone(){}};
  const recovered=paths.create(f.win,'stp_cascading_menu');assert(recovered.restoreGuided());assert.throws(()=>recovered.retry(),/payload.*missing|payload.*changed/);assert.equal(f.port.sent.filter(m=>m.type!=='ready').length,0);
 }
});

test('reload has an empty SDK queue but explicit replay preserves selected dual-route payloads',async()=>{
 const e=setup();e.api.canBegin('fixture_label');e.api.complete('stp_cascading_menu',rows());e.api.rate(4,'fixture');await settle();const old=e.api.current(),initial=e.port.sent.filter(m=>m.type!=='ready');
 const fresh=setup();fresh.win.localStorage=e.win.localStorage;fresh.win.SurfaceInputsDogfood={isGuided:()=>true,active:t=>t==='menu',context:()=>old.id,participant:()=>old.participant_label,phase:()=> 'feedback',registerCompletionGate(){},feedbackDone(){}};
 const restored=paths.create(fresh.win,'stp_cascading_menu');assert(restored.restoreGuided());assert.equal(fresh.win.SurfaceInputsTransport.pendingCount(),0);assert.equal(fresh.port.sent.filter(m=>m.type!=='ready').length,0);restored.retry();assert.deepEqual(fresh.port.sent.filter(m=>m.type!=='ready'),initial);assert.equal(fresh.requests.length,0);
});
module.exports={rows,setup};
