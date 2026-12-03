'use strict';
// Consumer-only regressions. Shared opening-page behavior is tested separately.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {environment}=require('./harness.js'),{attach}=require('./files-form-fixture.js'),typingTask=require('../keyboard/typing-task.js');
const root=path.join(__dirname,'..'),base='31773cf6bae9131a92a26554c43127af448a2e36';
const key=value=>({type:'keydown',key:value,code:value,keyCode:0,shiftKey:false,ctrlKey:false,metaKey:false,altKey:false});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function keyboard({hp=false,native=false,missing=false,marked=true}={}){
 const search=hp?'?task=hunt-and-peck':'?setting_preset=df&num_prompts=20&dataset=natural-language-punct';
 const e=environment(search),storage=new Map();
 e.win.location.pathname='/surface-inputs-dev/keyboard/index.html';e.doc.documentElement.hasAttribute=name=>marked&&name==='data-task-instruction-pages';
 e.win.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 e.win.SurfaceInputsTypingTask=typingTask;attach(e.win,e.requests);e.win.SurfaceInputsFormsConfig=require('../forms-config.js');
 if(!hp)e.win.SurfaceInputsTaskUploads={canBegin:()=>true,result:()=>true,stageResult:()=>true,commitResult(){}};
 e.doc.getElementById('unix-name').value='instruction_fixture';e.dataset.value='natural-language-punct';
 e.context.fetch=async()=>({ok:true,text:async()=>Array.from({length:12},(_,i)=>'Hello, prompt '+i+'!').join('\n')});
 let config,started=false;
 if(!missing)e.win.SurfaceInputsTaskInstructions={open:value=>{config=value;return{started:()=>started};}};
 e.load('transport.js');e.load('keyboard-capture.js');e.load('keyboard/keyboard-layout.js');e.load('keyboard/hunt-peck-forms.js');
 if(native){e.port.capabilityBehavior='v2';e.ready();}
 e.load('keyboard/script.js');for(const fn of e.doc.listeners.get('DOMContentLoaded')||[])await fn();
 return{...e,storage,config,start(){assert.equal(config.canStart(),true);config.onStart();started=true;}};
}

test('marked live keyboard/Menu pages load the opening gate before their engines',()=>{
 for(const [file,engine]of [['keyboard/index.html','script.js?v=typing-input-off-1'],['touchpad/menu.html','menu-task.js?v=menu-intent-1']]){
  const html=fs.readFileSync(path.join(root,file),'utf8');assert(html.includes('data-task-instruction-pages'));assert(html.includes("classList.add('task-instructions-pending')"));assert(html.indexOf('../task-instructions.js?v=opening-1')<html.indexOf(engine));assert(html.includes('../task-instructions.css?v=opening-design-2'));
 }
});

test('keyboard calculator and complete legacy Forms tail remain byte-identical',()=>{
 const actual=fs.readFileSync(path.join(root,'keyboard/script.js'),'utf8'),old=execFileSync('git',['show',base+':surface-inputs-dev/keyboard/script.js'],{encoding:'utf8'});
 const section=s=>s.slice(s.indexOf('    function calculatePromptResult('),s.indexOf('    function calculateAverageResults('));
 assert.equal(section(actual),section(old));assert.equal(actual.slice(actual.indexOf('    function submitPromptResultToGoogleForm(')),old.slice(old.indexOf('    function submitPromptResultToGoogleForm(')));
});

test('H&P opening preflight creates no run; first input timing excludes instruction reading and blocked keys',async()=>{
 const e=await keyboard({hp:true,native:true}),input=e.doc.getElementById('input-area');
 assert.equal(e.config.task,'hunt_peck');assert.equal(e.config.identity[0],e.doc.getElementById('unix-name-group'));
 input.dispatchEvent(key('x'));input.value='x';input.dispatchEvent({type:'input'});input.dispatchEvent(key('Enter'));await settle();
 assert.equal(e.win.SurfaceInputsTaskUploads.current(),null);assert.equal(e.requests.length,0);assert.equal(e.port.sent.filter(m=>m.type!=='ready').length,0);
 e.setNow(9000);e.start();assert.equal(input.value,'');assert.equal(e.win.SurfaceInputsTaskUploads.current(),null);
 const prompt=e.doc.getElementById('sample-text').innerText;
 for(let i=0;i<prompt.length;i++){e.setNow(10000+i*10);input.dispatchEvent(key(prompt[i]));input.value+=prompt[i];input.selectionStart=input.selectionEnd=input.value.length;input.dispatchEvent({type:'input',data:prompt[i],inputType:'insertText'});}
 e.setNow(12000);input.dispatchEvent(key('Enter'));await settle();
 const native=e.port.sent.filter(m=>m.type==='keyboard');assert.equal(native.length,1);assert.equal(native[0].input_event_stream,prompt+'⏎');assert.equal(native[0].elapsed_ms,(prompt.length-1)*10);assert.equal(e.requests.length,1);
});

test('marked keyboard without shared API fails closed even against direct dispatched input',async()=>{
 const e=await keyboard({hp:true,missing:true}),input=e.doc.getElementById('input-area');
 assert.equal(input.disabled,true);input.dispatchEvent(key('x'));input.value='x';input.dispatchEvent({type:'input'});input.dispatchEvent(key('Enter'));await settle();
 assert.equal(e.requests.length,0);assert.equal(e.win.SurfaceInputsTaskUploads.current(),null);
});

test('old unmarked test fixtures retain the original typing path',async()=>{
 const e=await keyboard({hp:true,marked:false,missing:true});assert.equal(e.config,undefined);const input=e.doc.getElementById('input-area');input.dispatchEvent(key('x'));input.value='x';input.dispatchEvent({type:'input'});assert(e.win.SurfaceInputsTaskUploads.current());
});

test('Menu callback keeps delivery validation adjacent to original model open and moves hint',()=>{
 const source=fs.readFileSync(path.join(root,'touchpad/menu-task.js'),'utf8');assert(source.includes("onStart(){if(finished||aborted||!activeFlow())return false;return win.SurfaceInputsPathResults.canBegin();}"));
 assert(source.includes("win.SurfaceInputsPathResults.canBegin();\n        if (state.resolved) {state.next();horizontal=null;}"));assert(source.includes('state.open(now())'));assert(source.includes("content:[copy]"));assert(source.includes("copy.className='instructions'"));assert(source.includes("hint.style.visibility='hidden'"));assert(source.includes("hint.setAttribute('aria-hidden','true')"));assert(source.includes('focus(){button.focus();}'));assert(!source.includes('button.click()'));
});
