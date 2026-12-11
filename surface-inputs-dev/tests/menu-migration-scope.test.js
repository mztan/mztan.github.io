'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process'),path=require('node:path');
const {week50OrCurrent}=require('./historical-week50-baseline.js');
const root=path.join(__dirname,'..'),base='ea976968e59ec5d7268fa588aba6ec6d3f954ce1';
const old=file=>execFileSync('git',['show',base+':surface-inputs-dev/'+file],{encoding:'utf8'});
test('Menu migration preserves every required typed family/metric/limit and old fixture byte',async()=>{
 const current=require('../telemetry-contract.json'),before=JSON.parse(old('telemetry-contract.json'));
 for(const key of Object.keys(before))assert.deepEqual(current[key],before[key],key);
 const {fixtures}=require('./generate-fixtures.js'),{conformanceFixtures}=require('./generate-v2-fixtures.js');
 assert.deepEqual(await fixtures(),JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/native-messages.json'))));
 assert.deepEqual(await conformanceFixtures(),JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/native-messages-v2.json'))));
});
test('original Menu model, paint and item geometry remain unchanged',()=>{
 assert.equal(require('./menu-profile-fixture.js').restoreMenuConfiguration(fs.readFileSync(path.join(root,'menu-tasks.js'),'utf8')),old('menu-tasks.js'));
 const source=fs.readFileSync(path.join(root,'touchpad/menu-task.js'),'utf8'),before=old('touchpad/menu-task.js');
 const geometry=s=>s.slice(s.indexOf('    const rowHeight ='),s.indexOf('    function render()'));
 const clean=s=>s.replace("        if(aborted)return;\n",'');
 assert.equal(clean(geometry(source)),clean(geometry(before)));
 for(const file of ['keyboard/script.js','metrics.js','keyboard-capture.js','keyboard/typing-task.js','keyboard/hunt-peck-forms.js','task-instructions.js','task-instructions.css','files-forms.js','files-forms-config.js','post-task-feedback.js','dogfood-flow.js','touchpad/files-task.js']){
  const actual=week50OrCurrent(file,name=>fs.readFileSync(path.join(root,name),'utf8'));
  assert.equal(file==='keyboard/script.js'?require('./typing-input-policy-fixture.js').restoreAutocorrectConfiguration(actual):file==='dogfood-flow.js'?require('./dogfood-launcher-fixture.js').restoreLauncher(actual):actual,old(file),file);
 }
});
