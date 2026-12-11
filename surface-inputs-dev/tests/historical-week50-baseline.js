// Frozen source immediately before the single-hand week. Historical whole-file
// change-scope tests use it for files extended by the new task; behavior tests
// continue to exercise the working tree.
'use strict';
const {execFileSync}=require('node:child_process');
const files=new Set(['index.html','dogfood-flow.js','keyboard/index.html','keyboard/script.js','keyboard/typing-task.js','post-task-feedback.js','transport.js','touchpad/scroll.html']);
const atWeek50=file=>execFileSync('git',['show','973290d6411cc4e4b161bf5f52d30b0e60fd774f:surface-inputs-dev/'+file],{encoding:'utf8'});
module.exports={atWeek50,week50OrCurrent:(file,read)=>files.has(file)?atWeek50(file):read(file)};
