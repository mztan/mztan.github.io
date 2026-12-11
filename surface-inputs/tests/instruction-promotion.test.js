'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const files=['task-instructions.js','task-instructions.css','keyboard/index.html','keyboard/script.js','touchpad/menu.html','touchpad/menu-task.js'];
test('PROD promotes the exact reviewed DEV instruction pages, gates and task code',()=>{
 for(const file of files)assert.deepEqual(fs.readFileSync(path.join(root,'surface-inputs',file)),fs.readFileSync(path.join(root,'surface-inputs-dev',file)),file);
});
test('all three PROD tasks retain fail-closed opening-page initialization before engines',()=>{
 for(const [file,engine]of [['keyboard/index.html','script.js?v=single-hand-toast-2'],['touchpad/menu.html','menu-task.js?v=menu-three-1']]){
  const html=fs.readFileSync(path.join(root,'surface-inputs',file),'utf8');
  assert(html.includes('data-task-instruction-pages'));
  assert(html.indexOf('task-instructions.js?v=opening-1')<html.indexOf(engine));
  assert(html.includes('task-instructions.css?v=opening-design-2'));
 }
 const gate=fs.readFileSync(path.join(root,'surface-inputs/task-instructions.js'),'utf8');
 assert(gate.includes("const env = win.location.pathname.split('/')[1]"));
 assert(gate.includes("['feedback', 'sent', 'sent_wait_ack'].includes(phase)"));
 const flow=fs.readFileSync(path.join(root,'surface-inputs/dogfood-flow.js'),'utf8');
 assert(flow.includes("if(!dev||!isGuided()"));
 assert(flow.includes("dev=env==='surface-inputs-dev'"));
});
