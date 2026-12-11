'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {profile, readTrials, sampleTrials, updateCue, createHandToast} = require('../keyboard/single-hand-task.js');
const profiles = require('../keyboard/typing-task.js');
const result = require('../keyboard/single-hand-results.js');
const flow = require('../dogfood-flow.js');
const {environment} = require('./harness.js');
const {createTransport, validate} = require('../transport.js');

const corpus = readFileSync(path.join(__dirname, '../keyboard/prompts/nat_lang_with_cap_punc.txt'), 'utf8');
const trials = readTrials(corpus);
const expectedLines = {
    left: [140, 55, 15, 3, 156, 74, 163, 73, 38, 39, 147, 76],
    right: [177, 146, 134, 107, 169, 130, 6, 139, 172, 7, 173, 106]
};
const sideKeys = {left: /[qwertasdfgzxcvb!]/i, right: /[yuiophjklnm',.?]/i};
test('the task selects the exact existing corpus prompts, biased toward the opposite side in each block', () => {
    assert.equal(profile.promptCount, 10);
    assert.equal(trials.length, 24);
    assert.equal(new Set(trials.map(trial => trial.text)).size, 24);
    assert.equal(new Set(trials.map(trial => trial.id)).size, 24);
    for (const hand of ['left', 'right']) {
        const block = trials.filter(trial => trial.hand === hand);
        assert.deepEqual(block.map(trial => trial.line), expectedLines[hand]);
        const opposite = hand === 'left' ? 'right' : 'left';
        for (const {id, line, text} of block) {
            assert.equal(id, `single_hand_${hand}_punc_${line}`);
            assert.equal(text, corpus.split(/\r?\n/)[line - 1]);
            assert.match(text, /[A-Z!?]/);
            assert.match(text, /[a-z]/);
            assert(text.split('').filter(c => sideKeys[opposite].test(c)).length > text.split('').filter(c => sideKeys[hand].test(c)).length);
        }
        const text = block.map(trial => trial.text).join('');
        assert([...text].some(c => /[A-Z!?]/.test(c) && sideKeys[opposite].test(c)));
        assert([...text].some(c => /[a-z]/.test(c) && sideKeys[opposite].test(c)));
    }
    assert.throws(() => readTrials('Only one line.\n'), /missing or invalid/);
    assert.equal(profiles.profile({pathname:'/surface-inputs-dev/keyboard/index.html',search:'?task=single-hand'}, {profile}), profile);
    assert.equal(profiles.profile({pathname:'/surface-inputs/keyboard/index.html',search:'?task=single-hand'}, {profile}), null);
    assert.equal(profiles.profile({pathname:'/surface-inputs-dev/keyboard/index.html',search:'?task=hunt-and-peck'}, {profile}).id, 'keyboard_hunt_and_peck');
});

test('each entry samples five distinct prompts per hand and varies the subset with the random draw', () => {
    const first = sampleTrials(trials, () => 0);
    const second = sampleTrials(trials, () => 0.999);
    for (const selected of [first, second]) {
        assert.deepEqual(selected.map(trial => trial.hand), [...Array(5).fill('left'), ...Array(5).fill('right')]);
        assert.equal(new Set(selected.map(trial => trial.id)).size, 10);
        for (const trial of selected) assert(trials.includes(trial));
    }
    const ids = (sample, hand) => sample.filter(trial => trial.hand === hand).map(trial => trial.id).sort();
    for (const hand of ['left', 'right']) assert.notDeepEqual(ids(first, hand), ids(second, hand));
});

test('cue switches on prompt 6 and is hidden outside play', () => {
    const {doc} = environment(), cue = doc.getElementById('single-hand-cue'), label = doc.getElementById('single-hand-label');
    const selected = sampleTrials(trials);
    updateCue(doc, selected[4]); assert.equal(cue.dataset.hand, 'left'); assert.equal(label.textContent, 'Left hand only');
    updateCue(doc, selected[5]); assert.equal(cue.dataset.hand, 'right'); assert.equal(label.textContent, 'Right hand only');
    updateCue(doc, null); assert.equal(cue.hidden, true);
});

test('large toast is triggered only at the hand boundaries and cleans up on dismissal and abort', () => {
    const e = environment(), toast = e.doc.getElementById('single-hand-toast');
    toast.hidden = true;
    const reminder = createHandToast(e.win);
    assert(toast.hidden);
    for (const index of [1, 2, 3, 4, 6, 7, 8, 9, 10]) reminder.showAt(index);
    assert(toast.hidden);
    reminder.showAt(0);
    assert.equal(e.doc.getElementById('single-hand-toast-label').textContent, 'Use your left hand only');
    assert.equal(toast.dataset.hand, 'left');
    assert(!toast.hidden);
    const first = [...e.timers.keys()][0];
    reminder.showAt(5);
    assert.equal(e.doc.getElementById('single-hand-toast-label').textContent, 'Use your right hand only');
    assert.equal(toast.dataset.hand, 'right');
    assert(!e.timers.has(first));
    e.runTimer([...e.timers.keys()][0]);
    assert(toast.hidden);
    reminder.showAt(5);
    e.win.dispatchEvent({type:'dogfood-task-abort'});
    assert(toast.hidden);
    assert.equal(e.timers.size, 0);
});

function memory() {
    const map = new Map();
    return {getItem:key => map.get(key) || null,setItem:(key,value) => map.set(key,value),removeItem:key => map.delete(key)};
}
function setup({native = true, singleHand = true, search = '?dogfood=df_fixture&task=single-hand', phase = 'idle'} = {}) {
    const e = environment(search), base = 'https://mztan.github.io/surface-inputs-dev/', destinations = [];
    e.win.localStorage = memory(); e.win.sessionStorage = memory(); e.context.URL = URL;
    Object.assign(e.win.location,{pathname:'/surface-inputs-dev/keyboard/index.html',href:base+'keyboard/index.html'+search,assign:url=>destinations.push(url),replace:url=>destinations.push(url)});
    e.doc.currentScript={src:base+'dogfood-flow.js'}; e.doc.readyState='loading'; e.doc.documentElement.classList.contains=()=>false;
    e.win.sessionStorage.setItem('arcade-dogfood-v3:surface-inputs-dev',JSON.stringify({version:3,...(singleHand?{singleHand:true}:{}),id:'df_fixture',stage:3,participant:'test_user',session:'test',tasks:[{sets:6,phase:'sent'},{sets:6,phase:'sent'},{sets:1,phase:'sent'},{sets:phase==='idle'?0:1,phase},{sets:0,phase:'idle'}]}));
    e.win.SurfaceInputsTransport=createTransport(e.win); e.win.SurfaceInputsDogfood=flow.create(e.win);
    if(native){e.port.capabilityBehavior='v2';e.ready();}
    return {...e, api:e.win.SurfaceInputsDogfood, sdk:e.win.SurfaceInputsTransport,destinations};
}

test('new guided runs route stale hunt-and-peck URLs to Single-hand; legacy sessions keep their existing task', () => {
    const fresh=setup({native:false,search:'?dogfood=df_fixture&task=hunt-and-peck'});
    fresh.doc.dispatchEvent({type:'DOMContentLoaded'});
    assert.equal(new URL(fresh.destinations[0]).searchParams.get('task'),'single-hand');
    const old=setup({native:false,singleHand:false,search:'?dogfood=df_fixture&task=single-hand'});
    old.doc.dispatchEvent({type:'DOMContentLoaded'});
    assert.equal(new URL(old.destinations[0]).searchParams.get('task'),'hunt-and-peck');
    assert.deepEqual(flow.tasks,['targeting','scrolling','typing','single_hand','menu']);
});

test('the native gate requires immutable requested-hand results and ACKs from both streams', () => {
    const {win,api,sdk,port,destinations} = setup();
    const r=result.create(win,profile), id=r.begin(); assert.equal(id,'df_fixture_single_hand');
    assert.throws(()=>r.stagePrompt({id:'bad',context:id,requested_hand:'right'}), /order/);
    for (const [index,t] of sampleTrials(trials, () => 0).entries()) {
        const observation={prompt_text:t.text+'⏎',input_event_stream:t.text+'⏎',details:{details_version:1}};
        const snapshot={id:'local'+index,context:id,requested_hand:t.hand,observation,result:{timeSpentMs:100}};
        r.stagePrompt(snapshot); r.stagePrompt(snapshot);
        const keyboard={...observation,id:'key'+index,task_id:profile.id,prompt_id:t.id,elapsed_ms:100};
        const arcade={id:'uxr'+index,task_id:profile.id,task_context_id:id,event_name:'uxr_result',elapsed_ms:100,details:{details_version:1,requested_hand:t.hand,prompt_id:t.id}};
        r.stageNativePrompt(snapshot.id,keyboard,arcade);
        sdk.submitKeyboardWithArcadeResult(keyboard,arcade);
    }
    assert.equal(port.sent.filter(m=>m.type==='keyboard').length,10);assert.equal(port.sent.filter(m=>m.event_name==='uxr_result').length,10);
    assert(port.sent.filter(m=>m.type!=='ready').every(m=>m.version===2 && m.task_id===profile.id && !!validate(m)));
    api.complete(profile.stage,null,null);assert(api.feedbackDone(id)); assert.equal(destinations.length,0);
    for(const m of port.sent.filter(m=>m.type!=='ready'))port.receive({version:2,id:m.id,status:'accepted'});
    assert(r.ready()); assert.equal(new URL(destinations[0]).pathname,'/surface-inputs-dev/touchpad/menu.html');
});

test('standalone browser data is retained locally without a collector request', () => {
    const {win,requests,port} = setup({native:false});
    const r=result.create(win,profile), id=r.begin();
    for (const [index,t] of sampleTrials(trials, () => 0).entries()) r.stagePrompt({id:'prompt'+index,context:id,requested_hand:t.hand,observation:{prompt_text:t.text},result:{timeSpentMs:1}});
    assert(r.ready()); assert.equal(requests.length,0); assert.equal(port.sent.length,0);
    assert.deepEqual(JSON.parse(win.localStorage.getItem(result.storageKey))[0].prompts.map(p=>p.requested_hand),sampleTrials(trials, () => 0).map(t=>t.hand));
});
