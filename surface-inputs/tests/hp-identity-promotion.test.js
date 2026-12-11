'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const beforeSingleHand=(env,file)=>execFileSync('git',['show','973290d:'+env+'/'+file],{cwd:root});
test('PROD promotes only the reviewed distinct H&P Keyboard intent ID and cache version',()=>{
 const current=require('./typing-input-policy-fixture.js').restoreAutocorrectConfiguration(beforeSingleHand('surface-inputs','keyboard/script.js').toString());
 const base=execFileSync('git',['show','8d6eb2e1c6ff4c8a41af0fdc8faec4ed1c25a981:surface-inputs/keyboard/script.js'],{encoding:'utf8'});
 const old='id:transport.newObservationId(), activity_id:nativeActivity(), prompt_id:promptId,';
 const renamed='id:transport.newObservationId(), ...(taskProfile ? {task_id:taskProfile.id} : {activity_id:nativeActivity()}), prompt_id:promptId,';
 assert.equal(current.replace(renamed,old),base);
 for(const file of ['keyboard/script.js','keyboard/index.html'])assert.deepEqual(beforeSingleHand('surface-inputs',file),beforeSingleHand('surface-inputs-dev',file),file);
});
