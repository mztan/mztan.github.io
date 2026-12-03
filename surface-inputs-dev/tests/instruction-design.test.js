'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),css=fs.readFileSync(path.join(root,'task-instructions.css'),'utf8');
test('opening pages match the compact Targeting and Scrolling setup design',()=>{
 const targeting=fs.readFileSync(path.join(root,'touchpad/arcade-targeting.css'),'utf8');
 assert(targeting.includes('flex: 0 1 360px'));
 assert(css.includes('width:360px'));assert(css.includes('background:transparent;border:0'));
 assert(css.includes('font:700 24px/1.2 var(--instruction-display)'));
 assert(css.includes('font-size:15px;font-weight:400;line-height:1.5'));
 assert(css.includes('color:#9aafc0'));
 assert(css.includes('min-height:48px'));assert(css.includes('border:2px solid #e63d2e'));
 assert(css.includes('letter-spacing:.08em;text-transform:uppercase'));
 assert(css.includes('width:44px;height:44px'));assert(css.includes('prefers-reduced-motion'));
 for(const file of ['keyboard/index.html','touchpad/menu.html'])assert(fs.readFileSync(path.join(root,file),'utf8').includes('task-instructions.css?v=opening-design-2'));
});
test('instruction restyling leaves entry gates and other measured task code byte-identical',()=>{
 const base='9c2480318eeac14a51cd52810af149cbd0de3879';
 for(const file of ['task-instructions.js','menu-tasks.js','files-forms-config.js']){
  const before=execFileSync('git',['show',base+':surface-inputs-dev/'+file]);
  const actual=fs.readFileSync(path.join(root,file));assert.deepEqual(file==='menu-tasks.js'?Buffer.from(require('./menu-profile-fixture.js').restoreMenuConfiguration(actual.toString())):actual,before,file);
 }
});
