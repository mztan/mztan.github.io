'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require(process.env.ARCADE_PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(__dirname,'../..'), env='/surface-inputs/', origin='https://mztan.github.io';
const {profile, readTrials, sampleTrials}=require(root+env+'keyboard/single-hand-task.js');
const trials=readTrials(fs.readFileSync(root+env+'keyboard/prompts/nat_lang_with_cap_punc.txt','utf8'));
const contract=require(root+env+'telemetry-contract.json');
const stateKey='arcade-dogfood-v3:surface-inputs', runId='df_11111111-2222-4333-8444-555555555555';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.txt':'text/plain','.svg':'image/svg+xml','.png':'image/png'};
async function check(browser,native,width,height) {
 const context=await browser.newContext({viewport:{width,height},reducedMotion:native?'no-preference':'reduce',serviceWorkers:'block'}),page=await context.newPage();
 const random=native?0:0.999, order=sampleTrials(trials,()=>random);
 const frames=[],errors=[],posts=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.exposeFunction('captureFixtureFrame',m=>frames.push(m));
 await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(req.method()!=='GET'){posts.push(req.method());return route.fulfill({status:200,body:'fixture only'});}
   if(u.origin!==origin||(!u.pathname.startsWith(env)&&u.pathname!=='/environment.js'))return route.abort();
   const file=path.resolve(root,'.'+u.pathname)+(u.pathname.endsWith('/')?'index.html':'');
   if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({body:fs.readFileSync(file),contentType:types[path.extname(file)]||'application/octet-stream'});
 });
 await page.addInitScript(({native,contract,stateKey,runId,random})=>{
   Math.random=()=>random;
   if(!sessionStorage.getItem(stateKey))sessionStorage.setItem(stateKey,JSON.stringify({version:3,singleHand:true,id:runId,stage:3,session:'fixture',participant:'fixture_user',tasks:[{sets:6,phase:'sent'},{sets:6,phase:'sent'},{sets:1,phase:'sent'},{sets:0,phase:'idle'},{sets:0,phase:'idle'}]}));
   if(!native)return;
   addEventListener('DOMContentLoaded',()=>{
     const c=new MessageChannel();c.port2.onmessage=({data})=>{const m=JSON.parse(data);
       if(m.type==='ready')c.port2.postMessage(JSON.stringify({version:1,type:'ready'}));
       else if(m.type==='capabilities')c.port2.postMessage(JSON.stringify({version:1,type:'capabilities',id:m.id,supported_versions:[1,2],message_types:contract.message_types,intent_contract_version:1,touchpad_metric_families:contract.touchpad_metric_families,limits:contract.limits}));
       else {captureFixtureFrame(m);c.port2.postMessage(JSON.stringify({version:m.version,id:m.id,status:'accepted'}));}
     };c.port2.start();window.postMessage(JSON.stringify({type:'surface_inputs_host',version:1}),location.origin,[c.port1]);
   });
 },{native,contract,stateKey,runId,random});
 try {
   await page.goto(origin+env+'index.html');
   await page.locator('#unix-name').fill('fixture_user');
   await page.locator('#start-dogfooding').click();
   await page.locator('#calibration-next').click();
   await page.waitForURL(/touchpad\/index\.html/);
   assert.equal(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).singleHand,stateKey),true);
   await page.evaluate(({stateKey,runId})=>{
      const state=JSON.parse(sessionStorage.getItem(stateKey));
      state.stage=3; state.id=runId;
      sessionStorage.setItem(stateKey,JSON.stringify(state));
      localStorage.setItem('surface-inputs-dev-single-hand-runs-v1','dev sentinel');
      localStorage.setItem('surface-inputs-dev-single-hand-feedback-v1','dev sentinel');
   },{stateKey,runId});
   await page.goto(origin+env+'keyboard/index.html?dogfood='+runId+'&task=hunt-and-peck');
   await page.waitForURL(/task=single-hand/);
   const start=page.locator('#task-instructions-start'),input=page.locator('#input-area'),cue=page.locator('#single-hand-cue'),toast=page.locator('#single-hand-toast');
   await start.waitFor({state:'visible'});assert.match(await page.locator('#task-instructions').innerText(),/first five prompts.*left hand.*right hand/s);
   assert.equal(await page.locator('#dogfood-skip').count(),0);
   assert(await input.isHidden());assert(await toast.isHidden());assert.equal(frames.length,0);assert.equal(posts.length,0);
   if(native)await page.waitForFunction(()=>SurfaceInputsTransport.getCapabilityState()==='v2');
   await start.click();await input.waitFor({state:'visible'});
   for(const [index,trial] of order.entries()){
     assert.equal(await cue.getAttribute('data-hand'),trial.hand);
     assert.equal(await cue.innerText(),trial.hand==='left'?'Left hand only':'Right hand only');
     assert.equal(await page.locator('#sample-text').innerText(),trial.text);
     assert.equal(await page.locator('#current-prompt').innerText(),String(index+1));
     if([0,5].includes(index)) {
       assert(await toast.isVisible());
       assert.equal(await toast.innerText(),`Use your ${trial.hand} hand only`);
       const motion=await toast.evaluate(el=>el.getAnimations().flatMap(a=>a.effect.getKeyframes().map(k=>Number(k.opacity))));
       assert.deepEqual(motion,native?[0,1,1,0]:[]);
       await page.waitForFunction(()=>Number(getComputedStyle(document.getElementById('single-hand-toast')).opacity)===1);
       const bounds=await toast.evaluate(el=>({toast:el.getBoundingClientRect().toJSON(),prompt:document.getElementById('sample-text').getBoundingClientRect().toJSON(),pointerEvents:getComputedStyle(el).pointerEvents,font:parseFloat(getComputedStyle(el).fontSize),focused:document.activeElement.id,icon:getComputedStyle(el.querySelector('svg')).transform,art:el.querySelector('use').getAttribute('href')}));
       for(const edge of ['left','right','top','bottom']) assert(Math.abs(bounds.toast[edge]-bounds.prompt[edge])<1);
       assert.equal(bounds.art,'#single-hand-icon-shape');
       assert.equal(bounds.icon,trial.hand==='left'?'matrix(-1, 0, 0, 1, 0, 0)':'none');
       assert.equal(bounds.pointerEvents,'none');assert(bounds.font>=20);assert.equal(bounds.focused,'input-area');
       if(process.env.ARCADE_FIXTURE_CAPTURE_DIR && native) await page.locator('.container').screenshot({path:path.join(process.env.ARCADE_FIXTURE_CAPTURE_DIR,`single-hand-${trial.hand}.png`)});
       if(index===0)await toast.waitFor({state:'hidden',timeout:4500});
     } else assert(await toast.isHidden());
     const layout=await page.evaluate(()=>({w:document.scrollingElement.scrollWidth,h:document.scrollingElement.scrollHeight,fit:document.getElementById('input-area').getBoundingClientRect().bottom<=innerHeight}));
     assert.deepEqual(layout,{w:width,h:height,fit:true});
     await input.pressSequentially(trial.text);await input.press('Enter');
     if(index<9 && (await page.locator('#current-prompt').innerText())===String(index+1)) throw new Error(JSON.stringify({errors, frames:frames.map(x=>x.type), alerts:await page.locator('#si-transport-status,#dogfood-status').allInnerTexts(), input:await input.evaluate(e=>({n:e.value.length,disabled:e.disabled,readOnly:e.readOnly,placeholder:e.placeholder})), phase:await page.evaluate(()=>SurfaceInputsDogfood.phase('single_hand'))}));
   }
   await page.locator('#post-task-feedback').waitFor({state:'visible'});assert(await cue.isHidden());assert(await toast.isHidden());assert(await input.isDisabled());
   if(native)await page.waitForFunction(()=>SurfaceInputsTransport.pendingCount()===0);
   await page.reload();await page.locator('#post-task-feedback').waitFor({state:'visible'});assert(await start.isHidden());assert(await toast.isHidden());
   if(native)await page.waitForFunction(()=>SurfaceInputsTransport.getCapabilityState()==='v2');
   await page.locator('input[name=feedback-ease][value="4"]').check();
   await page.locator('#feedback-comment').fill('Synthetic single-hand feedback.');await page.locator('#feedback-save').click();
   await page.waitForURL(/touchpad\/menu\.html/);await page.locator('#task-instructions-start').waitFor({state:'visible'});
   assert(await page.locator('#post-task-feedback').isHidden());assert.equal(await page.locator('#single-hand-cue,#single-hand-toast,#input-area').count(),0);
   assert(await page.evaluate(()=>!!localStorage.getItem('surface-inputs-single-hand-runs-v1')&&!!localStorage.getItem('surface-inputs-single-hand-feedback-v1')&&localStorage.getItem('surface-inputs-dev-single-hand-runs-v1')==='dev sentinel'&&localStorage.getItem('surface-inputs-dev-single-hand-feedback-v1')==='dev sentinel'));
   assert.deepEqual(errors,[]);assert.deepEqual(posts,[]);
   if(native){
     const keyboard=frames.filter(m=>m.type==='keyboard'),results=frames.filter(m=>m.event_name==='uxr_result'),feedback=frames.filter(m=>m.event_name==='feedback_submitted');
     assert.equal(keyboard.length,10); assert.equal(results.length,10);assert.equal(feedback.length,1);
     assert(frames.every(m=>m.version===2&&m.task_id===profile.id));
     for(const [i,t] of order.entries()){
       assert.equal(keyboard[i].prompt_id,t.id);assert.equal(keyboard[i].prompt_text,t.text+'⏎');assert.equal(keyboard[i].input_event_stream,t.text+'⏎');
       assert.equal(JSON.parse(results[i].details).requested_hand,t.hand);assert.equal(JSON.parse(results[i].details).prompt_id,t.id);
       assert.equal(results[i].task_context_id,runId+'_single_hand');
     }
     assert.equal(JSON.parse(feedback[0].details).ratings.ease,4);
   }else assert.deepEqual(frames,[]);
   console.log(JSON.stringify({width,height,nativeMock:native,prompts:10,handCue:true,feedbackRestored:true,menuEntryClean:true,downstreamWrites:0}));
 }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.ARCADE_CHROMIUM});try{await check(browser,true,832,542);await check(browser,false,700,320);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
