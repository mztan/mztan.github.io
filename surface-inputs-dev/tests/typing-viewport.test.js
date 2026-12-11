'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {week50OrCurrent}=require('./historical-week50-baseline.js');
const root=path.join(__dirname,'..'),base='d53e919587c4789bf21327b731d80683d66de57b';
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const old=file=>execFileSync('git',['show',base+':surface-inputs-dev/'+file],{encoding:'utf8'});
test('typing viewport fit is isolated to the main typing page and one scoped stylesheet',()=>{
 const html=read('keyboard/index.html');
 assert(html.includes('data-typing-viewport'));
 assert(html.includes('<link rel="stylesheet" href="typing-viewport.css?v=typing-fit-1">'));
 assert.equal(week50OrCurrent('keyboard/index.html',read).replace(' data-typing-viewport','').replace('    <link rel="stylesheet" href="typing-viewport.css?v=typing-fit-1">\n',''),old('keyboard/index.html'));
 const css=read('keyboard/typing-viewport.css');
 for(const match of css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{/g)){
  const selector=match[1].trim();if(selector.startsWith('@media'))continue;
  assert(selector.split(',\n').every(s=>s.trim().startsWith('html[data-typing-viewport]')),selector);
 }
 assert(css.includes('height: 100dvh;'));assert(css.includes('min-height: 0;'));assert(css.includes('box-sizing: border-box;'));assert(css.includes('overflow: hidden;'));assert(css.includes('font-size: 18px;'));
 assert(css.includes('.guided-dogfood .settings-panel { display: none; }'));assert(css.includes('overflow: auto;'));
});
test('typing viewport changes do not modify capture, automatic-correction policy, metrics, payloads or task behavior',()=>{
 for(const file of ['keyboard/script.js','keyboard/typing-task.js','keyboard/hunt-peck-forms.js','keyboard-capture.js','metrics.js','forms-config.js','task-uploads.js','transport.js','post-task-feedback.js','task-instructions.js'])assert.equal(week50OrCurrent(file,read),old(file),file);
});
test('Scroll fixed geometry and inner scrolling are unaffected by the typing-only viewport lock',()=>{
 for(const file of ['touchpad/scroll.html','touchpad/arcade-scroll.css','touchpad/scripts_dc.js','touchpad-observer.js'])assert.equal(week50OrCurrent(file,read),old(file),file);
 assert(!read('touchpad/scroll.html').includes('data-typing-viewport'));assert(!read('touchpad/scroll.html').includes('typing-viewport.css'));
});
