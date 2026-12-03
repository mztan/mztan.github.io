'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {MenuHorizontalTravel:H}=require('../menu-horizontal-metrics.js');
function straight(width=1000,depth=3){const h=new H(width,depth),cw=width/5;h.sample(cw*.5,0,2);h.sample(cw*1.5,1,2);h.visibility(depth);h.sample(cw*(depth-.5),2,depth);return h;}
function fields(h){return h.metrics();}
test('horizontal minimum and straight interpolation preserve CSS-pixel geometry for 3/5 levels',()=>{
 for(const [w,d]of [[1000,3],[1000,5],[338,3],[780,5]]){
  const m=fields(straight(w,d));assert.equal(m.stp_menu_horizontal_minimum_distance_px,(d-2)*w/5);assert.equal(m.stp_menu_horizontal_actual_distance_px,(d-2)*w/5);assert.equal(m.stp_menu_horizontal_path_efficiency,1);assert.equal(m.stp_menu_horizontal_trace_valid,true);assert.equal(m.stp_menu_horizontal_unavailable_reason,null);
 }
});
test('root approach and final-item interior/overshoot are excluded from frozen bounded traversal',()=>{
 const h=new H(1000,3);h.sample(-500,0,2);h.sample(190,1,2);h.sample(250,2,2);h.visibility(3);h.sample(900,3,3);
 const m=fields(h);assert.equal(m.stp_menu_horizontal_actual_distance_px,200);h.sample(250,4,3);h.invalidate('late_touch');h.geometry(2000);assert.deepEqual(fields(h),m);
});
test('backtracking counts absolute horizontal travel, vertical-only motion counts no extra distance',()=>{
 const h=new H(1000,5);h.sample(100,0,2);h.sample(300,1,2);h.sample(300,2,2);h.sample(500,3,3);h.sample(350,4,3);h.sample(650,5,4);h.visibility(5);h.sample(1000,6,5);
 const m=fields(h);assert.equal(m.stp_menu_horizontal_actual_distance_px,900);assert.equal(m.stp_menu_horizontal_minimum_distance_px,600);assert.equal(m.stp_menu_horizontal_path_efficiency,2/3);
});
test('backtrack into root is clipped at the first boundary rather than adding root travel',()=>{
 const h=new H(1000,3);h.sample(100,0,2);h.sample(300,1,2);h.sample(0,2,2);h.sample(300,3,2);h.visibility(3);h.sample(500,4,3);assert.equal(fields(h).stp_menu_horizontal_actual_distance_px,400);assert.equal(fields(h).stp_menu_horizontal_path_efficiency,.5);
});
test('sparse segments clip exact boundaries but cannot infer unopened submenus',()=>{
 assert.equal(fields(straight()).stp_menu_horizontal_actual_distance_px,200);
 const h=new H(1000,5);h.sample(100,0,2);h.sample(1000,1,2);assert.equal(fields(h).stp_menu_horizontal_actual_distance_px,null);assert.equal(fields(h).stp_menu_horizontal_unavailable_reason,'missing_final_crossing');
});
test('before-boundary wrong/dismiss resets continuity only; after-start preserves failure, never best retry',()=>{
 const a=new H(1000,3);a.sample(100,0,2);a.discontinuity('wrong_selection');a.sample(100,10,2);a.sample(300,11,2);a.visibility(3);a.sample(500,12,3);assert.equal(fields(a).stp_menu_horizontal_path_efficiency,1);
 for(const reason of ['wrong_selection','menu_dismissed','closed_menu_coverage']){const h=new H(1000,3);h.sample(100,0,2);h.sample(300,1,2);h.discontinuity(reason);h.sample(100,10,2);h.sample(500,11,3);const m=fields(h);assert.equal(m.stp_menu_horizontal_actual_distance_px,null);assert.equal(m.stp_menu_horizontal_path_efficiency,null);assert.equal(m.stp_menu_horizontal_unavailable_reason,reason);assert.equal(h.actual,100);}
});
test('interpolated boundary crossings must enter visible submenu panel spans, not just X columns',()=>{
 const bounds={first:{top:20,bottom:80},last:{top:40,bottom:100}};
 const h=new H(1000,3,bounds);h.sample(100,0,2,0);h.sample(300,1,2,100);h.visibility(3);h.sample(500,2,3,50);assert.equal(fields(h).stp_menu_horizontal_path_efficiency,1);
 const first=new H(1000,3,bounds);first.sample(100,0,2,0);first.sample(300,1,2,10);assert.equal(fields(first).stp_menu_horizontal_actual_distance_px,null);first.sample(100,2,3,50);first.sample(500,3,3,50);assert.equal(fields(first).stp_menu_horizontal_path_efficiency,1);
 const last=new H(1000,3,bounds);last.sample(100,0,2,50);last.sample(300,1,2,50);last.visibility(3);last.sample(500,2,3,200);assert.equal(fields(last).stp_menu_horizontal_unavailable_reason,'missing_final_crossing');assert.equal(fields(last).stp_menu_horizontal_actual_distance_px,null);last.sample(300,3,3,50);last.sample(500,4,3,50);assert.equal(fields(last).stp_menu_horizontal_actual_distance_px,400);assert.equal(fields(last).stp_menu_horizontal_path_efficiency,.5);
 const inside=new H(1000,3,bounds);inside.sample(100,0,2,50);inside.sample(300,1,2,50);inside.visibility(3);inside.sample(500,2,3,50);const frozen=fields(inside);inside.sample(900,3,3,-1000);assert.deepEqual(fields(inside),frozen);
});

test('asymmetric floating-point straight segments at viewport widths do not create false unavailable/efficiency',()=>{
 for(const w of [832,390,780,338,831.73,389.17])for(const d of [3,5])for(let count=2;count<=101;count++){
  const h=new H(w,d);h.sample(h.left-.17,0,d);for(let i=1;i<=count;i++)h.sample(h.left+(h.minimum+.19)*i/count,i,d);
  assert.equal(fields(h).stp_menu_horizontal_trace_valid,true);assert.equal(fields(h).stp_menu_horizontal_actual_distance_px,h.minimum);assert.equal(fields(h).stp_menu_horizontal_path_efficiency,1);
 }
 const h=new H(390,5);h.sample(h.left-1,0,5);h.sample(h.right-.001,1,5);assert.equal(fields(h).stp_menu_horizontal_path_efficiency,null);assert.equal(fields(h).stp_menu_horizontal_unavailable_reason,'missing_final_crossing');
});

test('an already-inside initial sample cannot be replaced by a best later pass',()=>{
 const h=new H(1000,3);h.sample(300,0,3);h.sample(100,1,3);h.sample(500,2,3);assert.equal(fields(h).stp_menu_horizontal_actual_distance_px,null);assert.equal(fields(h).stp_menu_horizontal_unavailable_reason,'missing_first_crossing');
});

test('root release anchoring does not measure excluded approach or bypass missing/invalid coverage',()=>{
 const h=new H(1000,3);h.anchor(100,0,2,50);assert.equal(fields(h).stp_menu_horizontal_actual_distance_px,null);assert.equal(h.started,false);h.sample(300,1,2,50);h.visibility(3);h.sample(500,2,3,50);assert.equal(fields(h).stp_menu_horizontal_path_efficiency,1);
 const invalid=new H(1000,3);invalid.sample(300,0,2);invalid.anchor(100,1,2);invalid.sample(500,2,3);assert.equal(fields(invalid).stp_menu_horizontal_unavailable_reason,'missing_first_crossing');
 const ongoing=new H(1000,3);ongoing.sample(100,0,2);ongoing.sample(300,1,2);ongoing.anchor(100,2,2);ongoing.visibility(3);ongoing.sample(500,3,3);assert.equal(fields(ongoing).stp_menu_horizontal_actual_distance_px,200);
});

test('invalid clock/input/resize/missing crossings are unavailable, not measured zero',()=>{
 for(const reason of ['stale_time','non_mouse_input','pointer_left','focus_lost','document_hidden','geometry_changed','pointer_cancelled']){const h=new H(1000,3);h.sample(100,0,2);h.sample(300,1,2);h.invalidate(reason);h.visibility(3);h.sample(500,2,3);assert.equal(fields(h).stp_menu_horizontal_actual_distance_px,null);assert.equal(fields(h).stp_menu_horizontal_trace_valid,false);assert.equal(fields(h).stp_menu_horizontal_minimum_distance_px,200);}
 const stale=new H(1000,3);stale.sample(100,10,2);stale.sample(300,9,2);assert.equal(fields(stale).stp_menu_horizontal_unavailable_reason,'stale_time');
 const missing=new H(1000,3);missing.sample(300,0,3);missing.sample(500,1,3);assert.equal(fields(missing).stp_menu_horizontal_unavailable_reason,'missing_first_crossing');assert.equal(fields(new H(1000,5)).stp_menu_horizontal_actual_distance_px,null);
});
