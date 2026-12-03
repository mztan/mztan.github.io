'use strict';
const assert=require('node:assert/strict');
function once(source,before,after){assert.equal(source.split(before).length-1,1,'Menu configuration hunk must occur exactly once');return source.replace(before,after);}
function restoreMenuClass(source){
 source=once(source,'constructor(onAllCompleted = () => {}, depths = MENU_LEGACY_DEPTHS) {','constructor(onAllCompleted = () => {}) {');
 return once(source,"            if (!Array.isArray(depths) || !depths.length || depths.some(depth => !Number.isInteger(depth) || depth < 2 || depth > MENU_LABELS.length)) throw new Error('Invalid Menu path depths.');\n            this.depths = Object.freeze(depths.slice());",'            this.depths = [3, 5];');
}
function restoreMenuConfiguration(source){
 source=restoreMenuClass(source);
 source=once(source,'    const MENU_LEGACY_DEPTHS = Object.freeze([3, 5]);\n    const MENU_TASK_DEPTHS = Object.freeze([3, 5, 5]);\n','');
 return once(source,'    return { MENU_LABELS, MENU_PATH, MENU_LEGACY_DEPTHS, MENU_TASK_DEPTHS, MenuTrials };','    return { MENU_LABELS, MENU_PATH, MenuTrials };');
}
module.exports={restoreMenuClass,restoreMenuConfiguration};
