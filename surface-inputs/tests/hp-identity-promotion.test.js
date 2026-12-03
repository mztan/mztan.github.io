'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
test('PROD promotes only the reviewed distinct H&P Keyboard intent ID and cache version',()=>{
 const current=require('./typing-input-policy-fixture.js').restoreAutocorrectConfiguration(fs.readFileSync(path.join(root,'surface-inputs/keyboard/script.js'),'utf8'));
 const base=execFileSync('git',['show','8d6eb2e1c6ff4c8a41af0fdc8faec4ed1c25a981:surface-inputs/keyboard/script.js'],{encoding:'utf8'});
 const old='id:transport.newObservationId(), activity_id:nativeActivity(), prompt_id:promptId,';
 const renamed='id:transport.newObservationId(), ...(taskProfile ? {task_id:taskProfile.id} : {activity_id:nativeActivity()}), prompt_id:promptId,';
 assert.equal(current.replace(renamed,old),base);
 for(const file of ['keyboard/script.js','keyboard/index.html'])assert.deepEqual(fs.readFileSync(path.join(root,'surface-inputs',file)),fs.readFileSync(path.join(root,'surface-inputs-dev',file)),file);
});
