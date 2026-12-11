'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {atWeek50,week50OrCurrent}=require('./historical-week50-baseline.js');
const root=path.resolve(__dirname,'..');
test('the H&P change only supplies its distinct v2 Keyboard intent ID; all measurements and routing remain unchanged',()=>{
 const before=execFileSync('git',['show','c3e568edade006ab87da9bedf5201d0ab985ca33:surface-inputs-dev/keyboard/script.js'],{encoding:'utf8'});
 const after=require('./typing-input-policy-fixture.js').restoreAutocorrectConfiguration(atWeek50('keyboard/script.js'));
 const old='id:transport.newObservationId(), activity_id:nativeActivity(), prompt_id:promptId,';
 const renamed='id:transport.newObservationId(), ...(taskProfile ? {task_id:taskProfile.id} : {activity_id:nativeActivity()}), prompt_id:promptId,';
 assert.equal(after.replace(renamed,old),before);
 assert.equal((after.split(renamed).length-1),1);
  for(const file of ['keyboard/hunt-peck-forms.js','files-forms-config.js','post-task-feedback.js','dogfood-flow.js','menu-tasks.js']){
   const source=week50OrCurrent(file,name=>fs.readFileSync(path.join(root,name),'utf8'));
   const actual=file==='dogfood-flow.js'?require('./dogfood-launcher-fixture.js').restoreLauncher(source):file==='menu-tasks.js'?require('./menu-profile-fixture.js').restoreMenuConfiguration(source):source;
   assert.equal(actual,execFileSync('git',['show','c3e568edade006ab87da9bedf5201d0ab985ca33:surface-inputs-dev/'+file],{encoding:'utf8'}),file);
  }
});
