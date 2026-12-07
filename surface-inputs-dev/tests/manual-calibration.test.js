'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const flow=require('../dogfood-flow.js'),{environment}=require('./harness.js'),{base,restoreLauncher}=require('./dogfood-launcher-fixture.js');
const env='surface-inputs-dev',stateKey='arcade-dogfood-v3:'+env,participantKey='arcade-participant-v1:'+env;
const saved={version:3,id:'df_previous',stage:1,session:'fixture-session',participant:'fixture_user',tasks:flow.tasks.map((_,i)=>({sets:i===0?6:0,phase:i===0?'sent':'idle'}))};
function fixture({existing=false,native=false,pathname='index.html',search='',marked=true}={}){
 const e=environment(search),session=new Map(),local=new Map(),destinations=[];let ids=0,pending=0,fail=false,focused=null;
 if(existing){session.set(stateKey,JSON.stringify(saved));local.set(participantKey,saved.participant);}
 const store=m=>({getItem:k=>m.get(k)||null,setItem(k,v){if(m===session&&fail)throw Error('Test storage unavailable');m.set(k,String(v));},removeItem:k=>m.delete(k)});
 const names=['unix-name','landing-status','dogfood-landing','start-dogfooding','dogfood-calibration','calibration-heading','calibration-practice','calibration-next','calibration-status'];
 const get=e.doc.getElementById,nodes=Object.fromEntries(names.map(id=>[id,get(id)]));
 for(const node of Object.values(nodes)){node.focus=()=>focused=node.id;node.blur=()=>{if(focused===node.id)focused=null;};}
 nodes['dogfood-calibration'].hidden=true;nodes['dogfood-landing'].hidden=false;nodes['calibration-next'].disabled=false;
 if(pathname!=='index.html')e.doc.getElementById=()=>null;
 const baseUrl='https://mztan.github.io/'+env+'/';e.win.location={pathname:'/'+env+'/'+pathname,href:baseUrl+pathname+search,search,assign:url=>destinations.push(url),replace:url=>destinations.push(url)};
 e.doc.currentScript={src:baseUrl+'dogfood-flow.js'};e.doc.readyState='loading';e.doc.documentElement.classList.contains=()=>false;e.doc.documentElement.hasAttribute=name=>marked&&pathname==='index.html'&&name==='data-dogfood-calibration';
 e.win.crypto.randomUUID=()=>String(++ids);e.win.sessionStorage=store(session);e.win.localStorage=store(local);e.win.SurfaceInputsTransport={usesNative:()=>native,pendingCount:()=>pending};
 const api=flow.create(e.win);e.doc.dispatchEvent({type:'DOMContentLoaded'});
 return {e,nodes,session,local,destinations,api,ids:()=>ids,focused:()=>focused,fail:v=>fail=v,pending:v=>pending=v};
}

test('Start Dogfooding validates the label and opens untimed practice; blank Next starts the original first task',()=>{
 for(const native of [false,true]){
  const f=fixture({native,search:'?session_id=fixture_session'}),n=f.nodes;
  n['calibration-next'].click();n['start-dogfooding'].click();assert.match(n['landing-status'].textContent,/Enter your unixname/);assert.equal(f.focused(),'unix-name');assert.equal(n['dogfood-calibration'].hidden,true);
  n['unix-name'].value=' fixture_user ';n['start-dogfooding'].click();assert.equal(n['dogfood-landing'].hidden,true);assert.equal(n['dogfood-calibration'].hidden,false);assert.equal(f.focused(),'calibration-heading');assert.equal(n['calibration-next'].disabled,false);assert.equal(f.api.getState(),null);assert.equal(f.ids(),0);assert.equal(f.session.size,0);assert.equal(f.destinations.length,0);
  n['calibration-next'].click();n['calibration-next'].click();const run=JSON.parse(f.session.get(stateKey));assert.equal(f.ids(),1);assert.equal(run.participant,'fixture_user');assert.equal(run.session,'fixture_session');assert.deepEqual(run.tasks,flow.tasks.map(()=>({sets:0,phase:'idle'})));assert.equal(run.stage,0);assert.equal(f.local.get(participantKey),'fixture_user');assert.equal(f.destinations.length,1);assert.equal(new URL(f.destinations[0]).pathname,'/surface-inputs-dev/touchpad/index.html');assert.equal(f.e.requests.length,0);
 }
});

test('the practice field cannot change retained state or travel into storage, URLs, or deliveries',()=>{
 const f=fixture({existing:true}),n=f.nodes,practice=n['calibration-practice'],sentinel='practice-only Ω 9841';assert.equal(n['unix-name'].value,saved.participant);
 n['start-dogfooding'].click();practice.value=sentinel;practice.dispatchEvent({type:'input'});practice.dispatchEvent({type:'change'});assert.equal(f.session.get(stateKey),JSON.stringify(saved));assert.deepEqual([...f.local.values()],[saved.participant]);assert.equal(f.destinations.length,0);
 practice.focus();n['calibration-next'].click();assert.equal(practice.value,'');assert.equal(f.focused(),null);assert(!JSON.stringify([...f.session,...f.local,...f.destinations]).includes(sentinel));assert.equal(f.e.requests.length,0);
});

test('leaving before Next discards practice and keeps the remembered label and previous run',()=>{
 const f=fixture({existing:true}),n=f.nodes;n['start-dogfooding'].click();n['calibration-practice'].value='discard me';f.e.win.dispatchEvent({type:'pagehide'});
 assert.equal(n['calibration-practice'].value,'');assert.equal(n['dogfood-calibration'].hidden,true);assert.equal(n['dogfood-landing'].hidden,false);assert.equal(n['unix-name'].value,saved.participant);assert.equal(f.session.get(stateKey),JSON.stringify(saved));assert.equal(f.ids(),0);n['calibration-next'].click();assert.equal(f.destinations.length,0);
});

test('Next retains existing delivery safeguards and lets the user retry a failed session write',()=>{
 const f=fixture({existing:true,native:true}),n=f.nodes;n['start-dogfooding'].click();f.fail(true);n['calibration-next'].click();assert.equal(n['calibration-next'].disabled,false);assert.match(n['calibration-status'].textContent,/storage unavailable/);assert.equal(f.session.get(stateKey),JSON.stringify(saved));assert.deepEqual(f.api.getState(),saved);
 f.fail(false);f.pending(1);n['calibration-next'].click();assert.equal(n['calibration-next'].disabled,true);assert.match(n['calibration-status'].textContent,/Waiting for pending telemetry/);assert.equal(f.destinations.length,0);f.pending(0);f.e.win.dispatchEvent({type:'surface-inputs-ack'});assert.equal(f.destinations.length,1);
});

test('standalone task links and saved guided task links never reopen calibration',()=>{
 const straight=fixture({pathname:'touchpad/index.html'});assert(!straight.api.isGuided());assert.equal(straight.destinations.length,0);assert.equal(straight.ids(),0);
 const resumed=fixture({existing:true,pathname:'touchpad/scroll.html',search:'?dogfood=df_previous'});assert(resumed.api.isGuided());assert(resumed.api.active('scrolling'));assert.deepEqual(resumed.api.getState(),saved);assert.equal(resumed.destinations.length,0);assert.equal(resumed.nodes['dogfood-calibration'].hidden,true);
});

test('calibration is launcher-only and uses an unnamed, non-submitting, assistance-off field',()=>{
 const dir=path.join(__dirname,'..'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),tag=html.match(/<textarea\b[^>]*id="calibration-practice"[^>]*>/)[0];
 assert.match(html,/<section id="dogfood-calibration"[^>]* hidden>/);assert.match(html,/<button id="calibration-next" type="button">Next<\/button>/);assert.match(html,/dogfood-flow\.js\?v=manual-calibration-1/);
 assert.match(tag,/aria-label="Surface Keyboard test box"/);assert.match(tag,/aria-describedby="calibration-instructions"/);assert.doesNotMatch(html,/Practice typing|Practice text isn’t saved or submitted\./);
 assert(!/<form\b/.test(html));assert(!/\b(?:name|autofocus|form)\b/.test(tag));for(const flag of ['autocomplete="off"','autocorrect="off"','autocapitalize="off"','spellcheck="false"'])assert(tag.includes(flag));
 assert.equal(restoreLauncher(fs.readFileSync(path.join(dir,'dogfood-flow.js'),'utf8')),execFileSync('git',['show',base+':surface-inputs-dev/dogfood-flow.js'],{encoding:'utf8'}));
});
