'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const policy=require('./typing-input-policy-fixture.js'),root=path.join(__dirname,'..');
const {atWeek50}=require('./historical-week50-baseline.js');
const source=()=>fs.readFileSync(path.join(root,'keyboard/script.js'),'utf8');
test('typing change is limited to exact autocorrect configuration hunks; capture, metrics and collectors stay unchanged',()=>{
 assert.equal(atWeek50('keyboard/script.js'),policy.expected());assert.equal(policy.restoreAutocorrectConfiguration(atWeek50('keyboard/script.js')),policy.original());
});
test('runtime forces OFF and clears browser assistance regardless of previous requested mode',()=>{
 const radios=['off','system','custom'].map(value=>({value,checked:false,disabled:false})),attrs={};
 const context={AUTOCORRECT_MODE:{OFF:'OFF',SYSTEM:'SYSTEM',CUSTOM:'CUSTOM'},userSelectedAutocorrectMode:'SYSTEM',document:{querySelectorAll:()=>radios},inputArea:{setAttribute:(key,value)=>attrs[key]=value}};
 vm.createContext(context);vm.runInContext(['getAutocorrectMode','updateAutocorrectRadioButtons','setAutocorrectRadioButtonsEnabled','configureInputArea'].map(name=>policy.block(source(),name)).join('\n'),context);
 for(const requested of ['SYSTEM','CUSTOM','OFF']){
  context.userSelectedAutocorrectMode=requested;context.configureInputArea();context.setAutocorrectRadioButtonsEnabled(true);
  assert.equal(context.getAutocorrectMode(),'OFF');assert.deepEqual(attrs,{spellcheck:'false',autocorrect:'off',autocomplete:'off',autocapitalize:'off'});
  assert.deepEqual(radios.map(r=>r.checked),[true,false,false]);assert.deepEqual(radios.map(r=>r.disabled),[false,true,true]);
 }
 context.setAutocorrectRadioButtonsEnabled(false);assert(radios.every(r=>r.disabled));context.setAutocorrectRadioButtonsEnabled(true);assert(radios.slice(1).every(r=>r.disabled));
});
test('textarea defaults, dataset defaults and URL overrides cannot silently enable correction',()=>{
 const html=fs.readFileSync(path.join(root,'keyboard/index.html'),'utf8');
 assert.match(html,/id="input-area"[^>]*autocomplete="off"[\s\S]*?autocorrect="off" autocapitalize="off" spellcheck="false"/);
 assert.match(html,/id="autocorrect-off"[^>]*checked/);assert.match(html,/id="autocorrect-system"[^>]*disabled/);assert.match(html,/id="autocorrect-custom"[^>]*disabled/);
 assert.equal((source().match(/autocorrect: AUTOCORRECT_MODE.OFF/g)||[]).length,8);assert(!source().includes('autocorrect: AUTOCORRECT_MODE.SYSTEM'));
 assert(!source().includes('userSelectedAutocorrectMode = AUTOCORRECT_MODE[modeUpper]'));assert(html.includes('script.js?v='));
});
