'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {environment}=require('./harness.js'),{attach}=require('./files-form-fixture.js');
const forms=require('../files-forms.js'),paths=require('../path-results.js'),hp=require('../keyboard/hunt-peck-forms.js'),profiles=require('../keyboard/typing-task.js'),flow=require('../../surface-inputs/dogfood-flow.js');
function memory(){const m=new Map();return{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}
function fixture(env,storage=memory()){
 const e=environment();e.win.localStorage=storage;e.win.location.pathname='/'+env+'/keyboard/index.html';attach(e.win,e.requests);e.load('transport.js');return e;
}
test('new dedicated PROD task stores remain separate from full DEV stores without changing destinations',()=>{
 const storage=memory();storage.setItem('surface-inputs-dev-hunt-peck-runs-v1',JSON.stringify(Array(50).fill({id:'old-dev'})));storage.setItem('surface-inputs-dev-menu-forms-v1','[{}]');
 const before=[storage.getItem('surface-inputs-dev-hunt-peck-runs-v1'),storage.getItem('surface-inputs-dev-menu-forms-v1')];
 const prod=fixture('surface-inputs',storage),dev=fixture('surface-inputs-dev',storage);
 const profile=profiles.profile({pathname:'/surface-inputs/keyboard/index.html',search:'?task=hunt-and-peck'});
 const h=hp.create(prod.win,profile);assert(h.canBegin('fixture'));h.begin('fixture');
 assert.equal(JSON.parse(storage.getItem('surface-inputs-hunt-peck-runs-v1')).length,1);
 const p=forms.create(prod.win,prod.win.SurfaceInputsFilesFormsConfig,{task_id:'stp_cascading_menu'});
 const d=forms.create(dev.win,dev.win.SurfaceInputsFilesFormsConfig,{task_id:'stp_cascading_menu'});
 assert.equal(p.storageKey,'surface-inputs-menu-forms-v1');assert.equal(d.storageKey,'surface-inputs-dev-menu-forms-v1');assert.deepEqual(p.list(),[]);
 assert.deepEqual([storage.getItem('surface-inputs-dev-hunt-peck-runs-v1'),storage.getItem('surface-inputs-dev-menu-forms-v1')],before);assert.equal(prod.requests.length,0);
});
test('Menu PROD result store never reads or relabels historical DEV results',()=>{
 const storage=memory();storage.setItem('surface-inputs-dev-menu-results-v1','[{"id":"dev-history"}]');
 const prod=fixture('surface-inputs',storage);const api=paths.create(prod.win,'stp_cascading_menu');assert.deepEqual(api.list(),[]);assert(api.canBegin('fixture'));assert.equal(storage.getItem('surface-inputs-dev-menu-results-v1'),'[{"id":"dev-history"}]');assert.equal(prod.requests.length,0);
});
test('old production v1 flow and retained receipts restart without mutation or submission',()=>{
 const e=fixture('surface-inputs'),session=memory(),dest=[];const old='{"version":1,"id":"df_old","stage":2,"tasks":[]}';session.setItem('arcade-dogfood-v1:surface-inputs',old);e.win.localStorage.setItem('surface-inputs-dev-feedback-v1','[{"message":{"id":"old-feedback"}}]');
 e.win.sessionStorage=session;e.win.location={pathname:'/surface-inputs/keyboard/index.html',href:'https://mztan.github.io/surface-inputs/keyboard/index.html?dogfood=df_old',search:'?dogfood=df_old',replace:u=>dest.push(u)};
 e.doc.currentScript={src:'https://mztan.github.io/surface-inputs/dogfood-flow.js'};e.doc.documentElement.classList.contains=()=>false;flow.create(e.win);assert(dest[0].endsWith('surface-inputs/index.html?dogfood_restart=1'));assert.equal(session.getItem('arcade-dogfood-v1:surface-inputs'),old);assert.equal(e.win.localStorage.getItem('surface-inputs-dev-feedback-v1'),'[{"message":{"id":"old-feedback"}}]');assert.equal(e.requests.length,0);
});
test('production requires all five tasks and Skip remains an exact-DEV-only no-op',()=>{
 const e=fixture('surface-inputs'),session=memory();e.win.sessionStorage=session;e.doc.currentScript={src:'https://mztan.github.io/surface-inputs/dogfood-flow.js'};e.win.location.href='https://mztan.github.io/surface-inputs/index.html';e.win.location.search='';e.doc.documentElement.classList.contains=()=>false;const api=flow.create(e.win);assert.equal(api.isDevelopment,false);api.skip();assert.equal(session.getItem('arcade-dogfood-v3:surface-inputs'),null);assert.deepEqual(flow.tasks,['targeting','scrolling','typing','single_hand','menu']);
});
