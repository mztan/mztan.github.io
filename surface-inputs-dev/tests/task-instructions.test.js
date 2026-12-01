'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {mount}=require('../task-instructions.js');
function fixture(phase=null,env='surface-inputs-dev',required=true){
 const windowListeners=new Map(),classes=new Set();let doc;
 class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.listeners=new Map();this.inert=false;this.hidden=false;this.disabled=false;this.attributes={};}
  appendChild(node){if(node.parent)node.parent.children=node.parent.children.filter(n=>n!==node);this.children.push(node);node.parent=this;return node;}
  contains(node){return this===node||this.children.some(child=>child.contains(node));}
  setAttribute(key,value){this.attributes[key]=value;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  focus(){doc.activeElement=this;}
 }
 const body=new Element('body'),app=new Element('div'),text=new Element('p'),identity=new Element('input');text.id='original-instruction';text.textContent='Read this, then start.';identity.id='participant';identity.value='fixture';app.appendChild(text);app.appendChild(identity);body.appendChild(app);
 const find=(node,id)=>node.id===id?node:node.children.map(child=>find(child,id)).find(Boolean);
 doc={body,createElement:tag=>new Element(tag),getElementById:id=>find(body,id),documentElement:{hasAttribute:()=>required,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)}}};
 const win={document:doc,location:{pathname:'/'+env+'/keyboard/index.html',origin:'https://mztan.github.io'},addEventListener(type,fn){if(!windowListeners.has(type))windowListeners.set(type,[]);windowListeners.get(type).push(fn);},SurfaceInputsDogfood:{isGuided:()=>phase!==null,phase:()=>phase}};
 const fire=async(target,type)=>{const event={target,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};for(const fn of windowListeners.get(type)||[]){fn(event);if(event.stopped)break;}if(!event.stopped)for(const fn of target.listeners.get(type)||[])await fn(event);return event;};
 return{win,doc,app,text,identity,classes,fire,api:mount(win),config:{task:'typing',title:'Typing',content:[text],identity:[identity]}};
}
test('reading moves the original instructions/identity but does not start or measure the task',async()=>{
 const f=fixture();let checks=0,starts=0;const api=f.api.open({...f.config,canStart:()=>{checks++;return true;},onStart:()=>starts++});
 assert.equal(api.started(),false);assert.equal(checks,0);assert.equal(starts,0);assert.equal(f.app.inert,true);assert.equal(f.text.parent.id,'task-instructions-content');assert.equal(f.identity.value,'fixture');assert.equal(f.doc.getElementById('task-instructions-title').textContent,'Typing');
 assert.equal((await f.fire(f.app,'keydown')).prevented,true);assert.equal((await f.fire(f.identity,'input')).prevented,false);assert.equal(starts,0);
 await f.fire(f.doc.getElementById('task-instructions-start'),'click');assert.equal(checks,1);assert.equal(starts,1);assert.equal(api.started(),true);assert.equal(f.app.inert,false);assert.equal(f.doc.getElementById('task-instructions').hidden,true);assert.equal((await f.fire(f.app,'input')).prevented,false);
});
test('source instructions hidden during loading become visible on the opening page',()=>{
 const f=fixture();f.text.hidden=true;f.api.open(f.config);assert.equal(f.text.hidden,false);assert.equal(f.text.parent.id,'task-instructions-content');
});
test('marked playfield input is blocked even before asynchronous engine setup opens the page',async()=>{
 const f=fixture();for(const type of ['keydown','beforeinput','input','paste','compositionend','pointerdown','pointerup','wheel'])assert.equal((await f.fire(f.app,type)).prevented,true,type);
});
test('failed readiness remains on the opening page and retries without starting measurement',async()=>{
 const f=fixture();let ready=false,starts=0;const api=f.api.open({...f.config,canStart:()=>{if(!ready)throw Error('Wait for v2');return true;},onStart:()=>starts++});const start=f.doc.getElementById('task-instructions-start');await f.fire(start,'click');assert.equal(starts,0);assert.equal(api.started(),false);assert.equal(start.disabled,false);assert.equal(f.doc.getElementById('task-instructions-status').textContent,'Wait for v2');ready=true;await f.fire(start,'click');assert.equal(starts,1);
});
test('a rejected original Start action cannot reveal an unstarted task',async()=>{
 const f=fixture();const api=f.api.open({...f.config,onStart:()=>false});await f.fire(f.doc.getElementById('task-instructions-start'),'click');assert.equal(api.started(),false);assert.equal(f.doc.getElementById('task-instructions').hidden,false);assert.equal(f.app.inert,true);assert.match(f.doc.getElementById('task-instructions-status').textContent,/could not start/);
});
test('duplicate Start presses invoke the original task start only once',async()=>{
 const f=fixture();let resolve,starts=0;const api=f.api.open({...f.config,canStart:()=>new Promise(r=>{resolve=r;}),onStart:()=>starts++});const button=f.doc.getElementById('task-instructions-start');const first=f.fire(button,'click');await f.fire(button,'click');resolve(true);await first;await f.fire(button,'click');assert.equal(starts,1);assert.equal(api.started(),true);
});
for(const event of ['dogfood-task-abort','pagehide'])test(event+' prevents a delayed readiness callback from starting a skipped/destroyed task',async()=>{
 const f=fixture();let resolve,starts=0;const api=f.api.open({...f.config,canStart:()=>new Promise(r=>{resolve=r;}),onStart:()=>starts++});const pending=f.fire(f.doc.getElementById('task-instructions-start'),'click');await f.fire(f.app,event);resolve(true);await pending;assert.equal(starts,0);assert.equal(api.started(),false);assert.equal(f.doc.getElementById('task-instructions-start').disabled,true);
});
test('aborting an already started task blocks queued playfield input before navigation finishes',async()=>{
 const f=fixture();const api=f.api.open(f.config);await f.fire(f.doc.getElementById('task-instructions-start'),'click');assert.equal(api.started(),true);await f.fire(f.app,'dogfood-task-abort');assert.equal(api.started(),false);assert.equal((await f.fire(f.app,'input')).prevented,true);
});
for(const phase of ['feedback','sent','sent_wait_ack'])test('retained '+phase+' restores without reopening instructions or restarting measurement',()=>{
 const f=fixture(phase);let starts=0;const api=f.api.open({...f.config,onStart:()=>starts++});assert.equal(api.started(),true);assert.equal(starts,0);assert.equal(f.doc.getElementById('task-instructions').hidden,true);assert.equal(f.text.parent.id,'task-instructions-content');assert.equal(f.app.inert,false);
});
test('Home remains environment-local and opening is idempotent',()=>{
 for(const env of ['surface-inputs-dev','surface-inputs']){const f=fixture(null,env);const api=f.api.open(f.config);assert.equal(f.api.open(f.config),api);const actions=f.doc.getElementById('task-instructions').children[0].children.at(-1);assert.equal(actions.children[1].href,'https://mztan.github.io/'+env+'/index.html');assert.equal(f.doc.body.children.filter(n=>n.id==='task-instructions').length,1);}
});
test('invalid instructions fail closed while legacy non-marked fixtures keep their existing behavior',async()=>{
 const f=fixture();assert.throws(()=>f.api.open({...f.config,content:[]}),/unavailable/);assert.equal((await f.fire(f.app,'input')).prevented,true);const old=fixture(null,'surface-inputs',false);assert.equal((await old.fire(old.app,'input')).prevented,false);
});
