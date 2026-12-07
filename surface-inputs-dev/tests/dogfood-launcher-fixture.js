'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const base='dc4758db2e801ad0011018f08c9f26553d057643';
function launchRange(source,start){
 const first=source.indexOf(start),last=source.indexOf('\n  if(!run)return;',first);
 assert(first>=0&&last>first);assert.equal(source.lastIndexOf(start),first);
 return [first,last];
}
function restoreLauncher(source){
 const original=execFileSync('git',['show',base+':surface-inputs-dev/dogfood-flow.js'],{encoding:'utf8'});
 const [start,end]=launchRange(source,'\n  if(start){');
 const [before,after]=launchRange(original,"\n  if(start)start.addEventListener('click',()=>{");
 return source.slice(0,start)+original.slice(before,after)+source.slice(end);
}
module.exports={base,restoreLauncher};
