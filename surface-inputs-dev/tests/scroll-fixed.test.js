'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {week50OrCurrent}=require('./historical-week50-baseline.js');
const root=path.join(__dirname,'..'),base='15513de21879c4c1cd1c7d381ddf915b4c97cb3f';
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const old=file=>execFileSync('git',['show',base+':surface-inputs-dev/'+file],{encoding:'utf8'});
const rule=selector=>{const css=read('touchpad/arcade-scroll.css'),start=css.indexOf(selector+' {');assert(start>=0,selector);return css.slice(start,css.indexOf('}',start)+1);};
test('Scroll frame and pane keep canonical700x588CSS-pixel dimensions without flex shrinking',()=>{
 const frame=rule('#scroll-body'),pane=rule('#scroll-body .scroll-container');
 for(const css of [frame,pane]){assert(css.includes('width: 700px;'));assert(css.includes('height: 588px;'));assert(!/\b(?:width|height):[^;]*(?:vw|vh|%|min\(|clamp\()/i.test(css));}
 assert(frame.includes('position: relative;'));assert(pane.includes('flex: none;'));assert(pane.includes('padding: 32px;'));assert(pane.includes('font-size: 32px;'));assert(pane.includes('line-height: 48px;'));
 assert.equal(520+2*32+2*2,588);assert(rule('#scroll-body .scrollable').includes('height: 520px;'));assert(rule('#scroll-body .targetbox').includes('height: 150.4px;'));
});
test('CSS change stays on the primary Arcade Scroll page and does not change reference studies or other task styles',()=>{
 const html=read('touchpad/scroll.html');assert(html.includes('<body class="arcade-scroll-page" oncontextmenu="return false;">'));assert(html.includes('arcade-scroll.css?v=scroll-fixed-1'));
 assert.equal(week50OrCurrent('touchpad/scroll.html',read).replace('class="arcade-scroll-page" ','').replace('arcade-scroll.css?v=scroll-fixed-1','arcade-scroll.css?v=task-instructions-1'),old('touchpad/scroll.html'));
 for(const file of ['touchpad/style_dc.css','touchpad/uxr/style_dc.css','touchpad/uxr/scroll.html','touchpad/arcade-targeting.css'])assert.equal(read(file),old(file),file);
});
test('Scroll success, target generation, audio timing, typed metrics and collectors remain byte-identical',()=>{
 for(const file of ['touchpad/scripts_dc.js','touchpad/scroll-audio.js','touchpad/event-logger.js','touchpad-observer.js','metrics.js','forms-config.js','task-uploads.js','dogfood-flow.js','post-task-feedback.js','transport.js'])assert.equal(file==='dogfood-flow.js'?require('./dogfood-launcher-fixture.js').restoreLauncher(week50OrCurrent(file,read)):week50OrCurrent(file,read),old(file),file);
});
