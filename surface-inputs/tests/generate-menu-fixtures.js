'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {environment}=require('./harness.js'),sdk=require('../transport.js'),paths=require('../path-results.js'),{MenuTrials,MENU_PATH,MENU_LABELS}=require('../menu-tasks.js'),{MenuHorizontalTravel}=require('../menu-horizontal-metrics.js');
function menuFixtures(){
 const e=environment();e.port.capabilityBehavior='manual';e.load('transport.js');e.ready();
 e.port.receive({version:1,type:'capabilities',id:e.port.controls.at(-1).id,supported_versions:[1,2],message_types:sdk.contract.message_types,intent_contract_version:1,touchpad_metric_families:[...sdk.contract.touchpad_metric_families,'menu'],limits:{...sdk.contract.limits,menu_details_utf8_bytes:2048}});
 const model=new MenuTrials(),entries=[];
 for(let i=0;i<2;i++){
  const t=i*1000,cw=780/5,rh=34.7,tops=[];
  for(let level=0;level<model.depth;level++)tops[level]=Math.min(level===0?0:tops[level-1]+MENU_PATH[level-1]*rh,347-MENU_LABELS[level].length*rh);
  const span=level=>({top:tops[level],bottom:tops[level]+MENU_LABELS[level].length*rh});
  const h=new MenuHorizontalTravel(780,model.depth,{first:span(1),last:span(model.depth-1)});model.open(t);
  for(let level=0;level<model.depth;level++){
   const x=(level+.5)*cw,y=tops[level]+(MENU_PATH[level]+.5)*rh,at=t+10+level*10;
   h.sample(x,at,model.visibleLevels,y);model.move(x,y,at);model.hover(level,MENU_PATH[level],at);h.visibility(model.visibleLevels);
  }
  model.select(model.depth-1,MENU_PATH[model.depth-1],t+100);const row={...model.results.at(-1),metrics:{...model.results.at(-1).metrics,...h.metrics()}};
  const record={id:'menu_interop_fixture',task:'stp_cascading_menu'},arcade=paths.message(record,row),intent=paths.menuIntentMessage(record,row);
  e.win.SurfaceInputsTransport.submitArcadeEvent(arcade);e.win.SurfaceInputsTransport.submitTouchpad(intent);
  const pair=e.port.sent.slice(-2);assert.equal(pair[0].details,pair[1].details);
  entries.push({name:'menu_depth_'+model.depth,arcade:pair[0],message:pair[1],raw:JSON.stringify(pair[1]),expected_details:pair[0].details});model.next();
 }
 return entries;
}
if(require.main===module){const entries=menuFixtures();const file=path.join(__dirname,'fixtures/native-menu-messages-v2.json');fs.writeFileSync(file,JSON.stringify(entries,null,2)+'\n');console.log('Generated '+entries.length+' actual SDK Menu intent/Arcade pairs: '+file);}
module.exports={menuFixtures};
