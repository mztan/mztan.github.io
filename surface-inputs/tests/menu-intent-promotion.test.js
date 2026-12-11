'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),base='8e68fad53362b9f3854d76b76f737a03cdaab708';
const runtime=["keyboard/exec_demo/document_editor/index.html", "keyboard/exec_demo/index.html", "keyboard/exec_demo/test-dp.html", "keyboard/index.html", "keyboard/script.js", "keyboard/typing-viewport.css", "menu-horizontal-metrics.js", "menu-tasks.js", "path-results.js", "task-navigation.js", "touchpad/arcade-scroll.css", "touchpad/files.html", "touchpad/index.html", "touchpad/menu-auto.css", "touchpad/menu-task.js", "touchpad/menu.html", "touchpad/scroll.html", "touchpad/textselection.html", "touchpad/uxr/fitts-latency.html", "touchpad/uxr/index.html", "touchpad/uxr/scroll.html", "touchpad/uxr/textselection.html", "touchpad/uxr/zoom.html", "touchpad/zoom.html"];
const read=(env,file)=>fs.readFileSync(path.join(root,env,file));
const beforeSingleHand=(env,file)=>execFileSync('git',['show','973290d:'+env+'/'+file],{cwd:root});
const laterChanges=new Set(['dogfood-flow.js','post-task-feedback.js','keyboard/typing-task.js','keyboard/index.html','keyboard/script.js','touchpad/files.html','touchpad/index.html','touchpad/scroll.html','touchpad/menu.html']);
const forHistory=(env,file)=>laterChanges.has(file)?beforeSingleHand(env,file):read(env,file);
const old=(env,file)=>execFileSync('git',['show',base+':'+env+'/'+file],{cwd:root});
test('PROD copies exactly the approved twenty-four current runtime assets; DEV remains untouched',()=>{
 assert.equal(runtime.length,24);for(const file of runtime){assert.deepEqual(forHistory('surface-inputs',file),forHistory('surface-inputs-dev',file),file);assert.deepEqual(forHistory('surface-inputs-dev',file),old('surface-inputs-dev',file),'DEV mutated: '+file);}
 for(const file of ['MENU_INTENT_MIGRATION.md','MENU_TASK.md','DEV_TASKS.md','BRIDGE_CONTRACT.md'])assert.equal(fs.existsSync(path.join(root,'surface-inputs',file)),false,'DEV doc copied: '+file);
});
test('promotion preserves Menu model/paint, other task calculations/capture and collector URLs',()=>{
 for(const file of ['metrics.js','keyboard-capture.js','keyboard/typing-task.js','keyboard/hunt-peck-forms.js','files-forms-config.js','files-forms.js','post-task-feedback.js','dogfood-flow.js','task-instructions.js','task-instructions.css','touchpad/path-tasks.css','touchpad/files-task.js']){
  const actual=forHistory('surface-inputs',file);
  const preserved=file==='dogfood-flow.js'?Buffer.from(require('../../surface-inputs-dev/tests/dogfood-launcher-fixture.js').restoreLauncher(actual.toString())):actual;
  assert.deepEqual(preserved,old('surface-inputs',file),file);
 }
 assert.equal(require('./menu-profile-fixture.js').restoreMenuConfiguration(read('surface-inputs','menu-tasks.js').toString()),old('surface-inputs','menu-tasks.js').toString());
 assert.equal(require('./typing-input-policy-fixture.js').restoreAutocorrectConfiguration(forHistory('surface-inputs','keyboard/script.js').toString()),old('surface-inputs','keyboard/script.js').toString());
 const before=JSON.parse(old('surface-inputs','telemetry-contract.json')),current=require('../telemetry-contract.json');for(const key of Object.keys(before))assert.deepEqual(current[key],before[key],key);
 assert.deepEqual(current.optional_touchpad_metric_families,['menu']);assert.equal(current.optional_limits.menu_details_utf8_bytes,2048);
 for(const file of ['tests/fixtures/native-messages.json','tests/fixtures/native-messages-v2.json'])assert.deepEqual(read('surface-inputs',file),old('surface-inputs',file),'original fixture changed');
});
test('actual PROD collectors use production keys and never mutate DEV custom-task history',()=>{
 const {environment}=require('./harness.js'),sdk=require('../transport.js'),paths=require('../path-results.js'),forms=require('../files-forms.js'),hp=require('../keyboard/hunt-peck-forms.js'),profile=require('../keyboard/typing-task.js').profile({pathname:'/surface-inputs/keyboard/index.html',search:'?task=hunt-and-peck'}),map=new Map();
 const e=environment();e.win.location.pathname='/surface-inputs/touchpad/menu.html';e.win.localStorage={getItem:key=>map.get(key)||null,setItem:(key,value)=>map.set(key,String(value)),removeItem:key=>map.delete(key)};
 const sentinel='[{"id":"dev-sentinel","status":"delivery_unknown"}]';for(const key of ['surface-inputs-dev-menu-results-v1','surface-inputs-dev-menu-forms-v1','surface-inputs-dev-files-results-v1','surface-inputs-dev-hunt-peck-runs-v1'])map.set(key,sentinel);
 e.win.SurfaceInputsTransport=sdk.createTransport(e.win);e.win.SurfaceInputsFilesForms=forms;e.win.SurfaceInputsFilesFormsConfig=require('../files-forms-config.js');
 const menu=forms.create(e.win,e.win.SurfaceInputsFilesFormsConfig,{task_id:'stp_cascading_menu'}),files=forms.create(e.win,e.win.SurfaceInputsFilesFormsConfig,{task_id:'stp_file_drag'}),typing=forms.create(e.win,e.win.SurfaceInputsFilesFormsConfig,{task_id:'keyboard_hunt_and_peck'});
 assert.equal(menu.storageKey,'surface-inputs-menu-forms-v1');assert.equal(files.storageKey,'surface-inputs-files-forms-v1');assert.equal(typing.storageKey,'surface-inputs-files-forms-v1:keyboard_hunt_and_peck');
 assert.deepEqual(paths.create(e.win,'stp_cascading_menu').list(),[]);assert.deepEqual(paths.create(e.win,'stp_file_drag').list(),[]);assert.equal(hp.create(e.win,profile).current(),null);
 for(const [key,value]of map.entries())if(key.startsWith('surface-inputs-dev-'))assert.equal(value,sentinel);
});
module.exports={runtime};
