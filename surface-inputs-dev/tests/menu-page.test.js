'use strict';
// Loads the real Menus/Circles/Files/Storefront page scripts against a minimal fake DOM/canvas and drives them
// with pointer events. Covers event → trial state → page text → completion → local save wiring.
// It does not prove canvas rendering, layout or physical touchpad behavior.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page(canvasId, globals = {}) {
    let clock = 1000;
    const timers = [];
    const listeners = target => {
        const map = new Map();
        target.addEventListener = (type, fn) => { if (!map.has(type)) map.set(type, []); map.get(type).push(fn); };
        target.dispatch = event => (map.get(event.type) || []).forEach(fn => fn(event));
        return target;
    };
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) {
            const el = listeners({ id, textContent: '', value: '', hidden: ['completion','menu-complete-toast'].includes(id), disabled: false, checked: false });
            el.focus = () => {};
            el.setAttribute = () => {};
            el.setPointerCapture = () => {};
            el.click = () => { if (el.onclick) el.onclick({}); el.dispatch({ type: 'click' }); };
            el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600 });
            el.fills = [];
            el.paths = [];
            let points = [];
            const ctx = { fillStyle: '', measureText: text => ({ width: String(text).length * 7 }), fillRect: (x, y, w, h) => el.fills.push({ style: ctx.fillStyle, x, y, w, h }),
                beginPath: () => { points = []; }, moveTo: (x, y) => points.push({ x, y }), lineTo: (x, y) => points.push({ x, y }),
                fill: () => el.paths.push({ style: ctx.fillStyle, points: points.slice() }),
                stroke: () => el.strokes.push({ style: ctx.strokeStyle, points: points.slice() }) };
            el.strokes = [];
            el.getContext = () => new Proxy(ctx, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
            elements.set(id, el);
        }
        return elements.get(id);
    };
    const radios = [1, 2, 3, 4, 5].map(v => ({ value: String(v), checked: false, disabled: false, focus() {} }));
    const form = element('completion-form');
    form.querySelector = q => q.includes(':checked') ? radios.find(r => r.checked) || null : radios[0];
    form.querySelectorAll = () => radios;
    form.submit = () => form.onsubmit({ preventDefault() {} });
    const storage = new Map();
    const doc = listeners({ getElementById: id => ['completion-skip','completion-export'].includes(id) ? null : element(id), hidden: false, body: { appendChild() {} }, createElement: () => ({ click() {}, remove() {} }) });
    const win = listeners(Object.assign({
        document: doc, devicePixelRatio: 1,
        performance: { now: () => clock },
        requestAnimationFrame: fn => { fn(); return 0; },
        setTimeout: fn => { timers.push(fn); return timers.length; },
        ResizeObserver: class { observe() {} },
        localStorage: { getItem: k => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
        Blob: class {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, clearTimeout() {}
    }, globals));
    doc.documentElement={getAttribute:()=> 'stp_cascading_menu'};doc.readyState='complete';
    win.crypto={randomUUID:()=> 'fixture-menu'};win.cancelAnimationFrame=()=>{};win.SurfaceInputsTransport={usesNative:()=>false,validate(){},canQueue:()=>true};
    require('./files-form-fixture.js').attach(win);element('menu-participant').value='fixture-label';
    const context = vm.createContext({ window: win, navigator: { userAgent: 'node' } });
    const files = ['menu-horizontal-metrics.js','menu-tasks.js', 'path-results.js', 'touchpad/menu-task.js'];
    for (const file of files) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
        if(file==='menu-tasks.js'){
            const Original=win.SurfaceInputsMenuTasks.MenuTrials;
            win.SurfaceInputsMenuTasks.MenuTrials=class extends Original{constructor(...args){super(...args);win.testMenuModel=this;}};
        }
    }
    const canvas = element(canvasId);
    const pointer = (type, x, y, extra = {}) => {
        clock += 4;
        canvas.dispatch(Object.assign({ type, pointerType: 'mouse', isPrimary: true, buttons: 0,
            button: type === 'pointermove' ? -1 : 0, clientX: x, clientY: y, timeStamp: clock }, extra));
    };
    const wheel = (deltaY, extra = {}) => {
        clock += 4;
        let prevented = false;
        canvas.dispatch({ type: 'wheel', deltaX: 0, deltaY, deltaMode: 0, clientX: 500, clientY: 300, timeStamp: clock, ...extra,
            preventDefault: () => { prevented = true; } });
        return prevented;
    };
    const flush = () => { while (timers.length) timers.shift()(); };
    const saved = () => JSON.parse(storage.get('surface-inputs-dev-menu-results-v1') || '[]');
    return { win, element, radios, form, pointer, wheel, flush, saved, tick: ms => { clock += ms; }, now: () => clock };
}

test('menu page: wrong pick, three paths, standard feedback and saved local results', () => {
    const p = page('menu-canvas');
    const { MENU_LABELS, MENU_PATH } = p.win.SurfaceInputsMenuTasks;
    const W = 1000, H = 600, rh = Math.min(36, H / 10), cw = W / 5, tops = [];
    for (let l = 0; l < 5; l++) tops[l] = Math.min(l === 0 ? 0 : tops[l - 1] + MENU_PATH[l - 1] * rh, H - MENU_LABELS[l].length * rh);
    const at = (l, i) => [l * cw + cw / 2, tops[l] + i * rh + rh / 2];
    const hover = (l, i) => { const [x, y] = at(l, i); p.pointer('pointermove', x - 8, y); p.pointer('pointermove', x, y); };
    const click = (l, i) => { hover(l, i); const [x, y] = at(l, i); p.pointer('pointerdown', x, y, { buttons: 1 }); p.pointer('pointerup', x, y); };

    assert.equal(p.element('requested-path').textContent, 'File → New → Document');
    click(0, 0);
    assert.match(p.element('status').textContent, /Different option/);
    assert(!p.element('status').textContent.includes('Reopen'));
    hover(0, 2); hover(1, 0); click(2, 1);
    assert.equal(p.element('status').textContent, '✓ Complete');
    assert.equal(p.element('menu-complete-toast').hidden,false);
    p.tick(600);p.flush();
    assert.equal(p.element('trial').textContent,'Path 2 of 3');
    assert.equal(p.element('requested-path').textContent, 'File → New → Document → 5×8 → Pageless');
    // Click on empty space dismisses without counting a wrong selection.
    p.pointer('pointerdown', 990, 590, { buttons: 1 }); p.pointer('pointerup', 990, 590);
    assert.match(p.element('status').textContent, /Menu reopened/);
    hover(0, 2); hover(1, 0); hover(2, 1); hover(3, 2); click(4, 1);
    p.flush();finishThird(p);
    assert.equal(p.element('completion').hidden, false);
    assert.equal(p.element('completion-title').textContent, 'Feedback');
    assert.equal(p.element('completion-status').textContent, '');
    assert.equal(p.element('completion-retry').hidden, true);
    assert.equal(p.element('completion-forms-retry').hidden, true);
    p.element('completion-save').click();
    assert.match(p.element('completion-status').textContent, /Choose a rating/);
    assert.equal(p.saved()[0].rating_saved, false);
    p.radios[3].checked = true;
    p.element('completion-comment').value = 'Fixture Menu feedback';
    p.element('completion-save').click();
    const [run] = p.saved();
    assert.equal(run.task, 'stp_cascading_menu');
    assert.equal(run.ease, 4);
    assert.equal(run.comment, 'Fixture Menu feedback');
    const [shallow, deep] = run.targets;
    assert.deepEqual(run.targets.map(row=>row.status), ['completed', 'completed', 'completed']);
    assert.equal(shallow.metrics.stp_menu_attempt_count, 2);
    assert.equal(shallow.metrics.stp_menu_wrong_selection_count, 1);
    assert.equal(shallow.metrics.stp_menu_first_attempt_success, 0);
    assert.equal(deep.metrics.stp_menu_dismissal_count, 1);
    assert.equal(deep.metrics.stp_menu_first_attempt_success, 1);
    assert.equal(deep.metrics.stp_menu_deepest_level, 5);
    assert.ok(deep.metrics.total_cursor_distance_px > 0);
    assert.equal(deep.trace_valid, true);
});

test('menu page: direct touch still selects but invalidates that path\'s cursor trace', () => {
    const p = page('menu-canvas');
    const { MENU_LABELS, MENU_PATH } = p.win.SurfaceInputsMenuTasks;
    const H = 600, rh = 36, cw = 200, tops = [];
    for (let l = 0; l < 5; l++) tops[l] = Math.min(l === 0 ? 0 : tops[l - 1] + MENU_PATH[l - 1] * rh, H - MENU_LABELS[l].length * rh);
    const at = (l, i) => [l * cw + cw / 2, tops[l] + i * rh + rh / 2];
    const hover = (l, i) => { const [x, y] = at(l, i); p.pointer('pointermove', x - 8, y); p.pointer('pointermove', x, y); };
    const click = (l, i) => { hover(l, i); const [x, y] = at(l, i); p.pointer('pointerdown', x, y, { buttons: 1 }); p.pointer('pointerup', x, y); };
    const [tx, ty] = at(0, 0);
    p.pointer('pointerdown', tx, ty, { pointerType: 'touch', buttons: 1 });
    p.pointer('pointerup', tx, ty, { pointerType: 'touch' });
    assert.match(p.element('status').textContent, /Different option/);
    assert(!p.element('status').textContent.includes('Reopen'));
    hover(0, 2); hover(1, 0); click(2, 1);
    p.tick(600);p.flush();
    hover(0, 2); hover(1, 0); hover(2, 1); hover(3, 2); click(4, 1);
    p.flush();finishThird(p);
    p.element('completion-skip').click();
    const [shallow, deep] = p.saved()[0].targets;
    assert.equal(shallow.trace_valid, false);
    assert.ok(!('total_cursor_distance_px' in shallow.metrics));
    assert.equal(deep.trace_valid, true);
});

test('menu page: stale pointer and pen interruption omit cursor distance without changing selection outcome', () => {
    for(const extra of [{timeStamp:0},{pointerType:'pen'}]){
        const p=page('menu-canvas');
        p.pointer('pointerdown',100,90,{buttons:1,...extra});
        p.pointer('pointerup',100,90,extra);
        const {MENU_PATH}=p.win.SurfaceInputsMenuTasks;
        const choose=depth=>{for(let l=0;l<depth;l++){const tops=[0,72,72,108,180],x=l*200+100,y=tops[l]+MENU_PATH[l]*36+18;p.pointer('pointermove',x-8,y);p.pointer('pointermove',x,y);if(l===depth-1){p.pointer('pointerdown',x,y,{buttons:1});p.pointer('pointerup',x,y);}}};
        choose(3);p.tick(600);p.flush();choose(5);p.flush();finishThird(p);p.element('completion-skip').click();
        const saved=p.saved();assert.equal(saved.length,1);assert.equal(saved[0].targets[0].status,'completed');assert.equal(saved[0].targets[0].trace_valid,false);assert(!('total_cursor_distance_px' in saved[0].targets[0].metrics));
    }
});

test('menu page: the requested path is shaded gray, other rows white, hover blue', () => {
    const p = page('menu-canvas');
    const canvas = p.element('menu-canvas');
    const GRAY = 'rgb(205, 209, 215)', WHITE = 'rgb(245, 247, 250)', BLUE = 'rgb(194, 222, 255)';
    // Item fills are inset 1 px; the full-canvas background is drawn at (0, 0).
    const fillAt = (level, item) => {
        const rects = canvas.fills.filter(f => f.x === level * 200 + 1 && f.y === item * 36 + 1);
        return rects.length ? rects[rects.length - 1].style : null;
    };
    assert.equal(fillAt(0, 2), GRAY); // File
    assert.equal(fillAt(0, 0), WHITE); // Edit
    canvas.fills.length = 0;
    p.pointer('pointermove', 100, 2 * 36 + 18); // hover File: blue wins, its submenu opens
    assert.equal(fillAt(0, 2), BLUE);
    assert.equal(fillAt(1, 0), null); // New sits at the parent's row, not row 0
    const newTop = 2 * 36 + 1;
    assert.equal(canvas.fills.filter(f => f.x === 201 && f.y === newTop).pop().style, GRAY);
    assert.equal(canvas.fills.filter(f => f.x === 201 && f.y === newTop + 36).pop().style, WHITE);
});

function chooseMenu(p,depth){
    const {MENU_LABELS,MENU_PATH}=p.win.SurfaceInputsMenuTasks,tops=[];
    for(let l=0;l<depth;l++)tops[l]=Math.min(l===0?0:tops[l-1]+MENU_PATH[l-1]*36,600-MENU_LABELS[l].length*36);
    for(let l=0;l<depth;l++){const x=l*200+100,y=tops[l]+MENU_PATH[l]*36+18;p.pointer('pointermove',x-8,y);p.pointer('pointermove',x,y);if(l===depth-1){p.pointer('pointerdown',x,y,{buttons:1});p.pointer('pointerup',x,y);}}
}
test('Menu auto opens, blocks toast input and starts the next clock after the transition',()=>{
    const p=page('menu-canvas'),model=p.win.testMenuModel;
    assert.equal(model.visibleLevels,1);assert.equal(model.startedAtMs,1000);
    chooseMenu(p,3);const first=model.results[0];assert.equal(p.element('menu-complete-toast').hidden,false);assert.equal(p.element('trial').textContent,'Path 1 of 3');
    p.pointer('pointerdown',100,20,{buttons:1});p.pointer('pointerup',100,20);assert.equal(model.results.length,1);assert.deepEqual(model.results[0],first);
    p.tick(600);p.flush();assert.equal(model.targetIndex,1);assert.equal(model.visibleLevels,1);assert.equal(model.startedAtMs,p.now());assert.equal(p.element('trial').textContent,'Path 2 of 3');assert.equal(p.saved().length,0);
    chooseMenu(p,5);const second=model.results[1];p.tick(600);p.flush();assert.equal(p.saved().length,0);assert.equal(model.targetIndex,2);assert.equal(p.element('completion').hidden,true);finishThird(p);assert.equal(p.saved().length,1);assert.equal(p.saved()[0].targets[1].elapsed_ms,second.elapsed_ms);assert.deepEqual(model.results[0],first);
});
test('failed second-path preflight has an explicit recovery with a fresh clock and intact first row',()=>{
    const p=page('menu-canvas'),model=p.win.testMenuModel;chooseMenu(p,3);const first=model.results[0],original=p.win.SurfaceInputsPathResults.canBegin;
    p.win.SurfaceInputsPathResults.canBegin=()=>{throw Error('fixture storage unavailable');};p.tick(600);p.flush();
    assert.equal(model.targetIndex,1);assert.equal(model.startedAtMs,null);assert.equal(model.visibleLevels,0);assert.equal(p.element('menu-resume').hidden,false);assert.match(p.element('status').textContent,/not timed/);assert.equal(p.saved().length,0);
    p.tick(9000);p.win.SurfaceInputsPathResults.canBegin=original;p.element('menu-resume').click();assert.equal(model.visibleLevels,1);assert.equal(model.startedAtMs,p.now());assert.equal(p.element('menu-resume').hidden,true);assert.deepEqual(model.results[0],first);
});
test('third-path readiness retry preserves both completed rows and excludes the blocked wait',()=>{
    const p=page('menu-canvas'),model=p.win.testMenuModel;chooseMenu(p,3);p.tick(600);p.flush();chooseMenu(p,5);const before=JSON.stringify(model.results),original=p.win.SurfaceInputsPathResults.canBegin;p.win.SurfaceInputsPathResults.canBegin=()=>{throw Error('fixture third-path blocked');};p.tick(600);p.flush();assert.equal(model.targetIndex,2);assert.equal(model.startedAtMs,null);assert.equal(p.saved().length,0);p.tick(9000);p.win.SurfaceInputsPathResults.canBegin=original;p.element('menu-resume').click();assert.equal(model.startedAtMs,p.now());assert.equal(JSON.stringify(model.results),before);finishThird(p);assert.equal(p.saved()[0].targets.length,3);
});
test('abort and pagehide cancel completion toasts without next paths or late results',()=>{
    for(const event of ['dogfood-task-abort','pagehide'])for(const target of [0,1,2]){
        const p=page('menu-canvas'),model=p.win.testMenuModel;chooseMenu(p,3);for(let index=0;index<target;index++){p.tick(600);p.flush();chooseMenu(p,5);}
        const index=model.targetIndex;p.win.dispatch({type:event});p.tick(1000);p.flush();assert.equal(model.targetIndex,index);assert.equal(p.saved().length,0);assert.equal(p.element('menu-complete-toast').hidden,true);
    }
});
test('hidden document defers the next root and resumes it only when visible',()=>{
    const p=page('menu-canvas'),model=p.win.testMenuModel;chooseMenu(p,3);p.win.document.hidden=true;p.tick(600);p.flush();assert.equal(model.targetIndex,0);assert.equal(p.saved().length,0);
    p.tick(1000);p.win.document.hidden=false;p.win.document.dispatch({type:'visibilitychange'});assert.equal(model.targetIndex,1);assert.equal(model.startedAtMs,p.now());
});
test('wrong submenu selection after horizontal traversal begins reopens without resetting failed coverage',()=>{
    const p=page('menu-canvas');
    p.pointer('pointermove',92,90);p.pointer('pointermove',100,90);
    p.pointer('pointermove',292,126);p.pointer('pointermove',300,126);p.pointer('pointerdown',300,126,{buttons:1});p.pointer('pointerup',300,126);
    assert.equal(p.win.testMenuModel.visibleLevels,1);assert.equal(p.win.testMenuModel.startedAtMs,1000);chooseMenu(p,3);p.tick(600);p.flush();chooseMenu(p,5);p.tick(600);p.flush();finishThird(p);
    const first=p.saved()[0].targets[0];assert.equal(first.metrics.stp_menu_wrong_selection_count,1);assert.equal(first.metrics.stp_menu_attempt_count,2);assert.equal(first.metrics.stp_menu_horizontal_actual_distance_px,null);assert.equal(first.metrics.stp_menu_horizontal_path_efficiency,null);assert.equal(first.metrics.stp_menu_horizontal_unavailable_reason,'wrong_selection');
});
test('clicking the gray root without a hover sample still establishes a real first-submenu crossing',()=>{
    const p=page('menu-canvas');
    p.pointer('pointerdown',100,90,{buttons:1});p.pointer('pointerup',100,90);
    p.pointer('pointermove',292,90);p.pointer('pointermove',300,90);
    p.pointer('pointermove',492,126);p.pointer('pointermove',500,126);p.pointer('pointerdown',500,126,{buttons:1});p.pointer('pointerup',500,126);
    p.tick(600);p.flush();chooseMenu(p,5);p.tick(600);p.flush();finishThird(p);
    const first=p.saved()[0].targets[0];assert.equal(first.trace_valid,true);assert.equal(first.metrics.clicks_total,2);assert.equal(first.metrics.stp_menu_horizontal_trace_valid,true);assert.equal(first.metrics.stp_menu_horizontal_actual_distance_px,200);assert.equal(first.metrics.stp_menu_horizontal_path_efficiency,1);
});
test('continuous mouse overshoot before final submenu exists is counted rather than invalidated',()=>{
    const p=page('menu-canvas');
    p.pointer('pointermove',100,90);p.pointer('pointermove',500,90);p.pointer('pointermove',300,90);p.pointer('pointermove',500,126);p.pointer('pointerdown',500,126,{buttons:1});p.pointer('pointerup',500,126);
    p.tick(600);p.flush();
    p.pointer('pointermove',100,90);p.pointer('pointermove',300,90);p.pointer('pointermove',950,90);p.pointer('pointermove',500,126);p.pointer('pointermove',700,198);p.pointer('pointermove',900,234);p.pointer('pointerdown',900,234,{buttons:1});p.pointer('pointerup',900,234);
    p.tick(600);p.flush();finishThird(p);
    const rows=p.saved()[0].targets;
    for(const row of rows.slice(0,2)){assert.equal(row.trace_valid,true);assert.equal(row.metrics.stp_menu_attempt_count,1);assert.equal(row.metrics.clicks_total,1);assert.equal(row.metrics.stp_menu_horizontal_trace_valid,true);assert.equal(row.metrics.stp_menu_horizontal_path_efficiency,.5);assert.equal(row.metrics.stp_menu_horizontal_unavailable_reason,null);}
    assert.equal(rows[0].metrics.stp_menu_horizontal_actual_distance_px,400);assert.equal(rows[1].metrics.stp_menu_horizontal_actual_distance_px,1200);
});
test('excluded root held-button jitter does not poison a later observed mouse traversal',()=>{
    const p=page('menu-canvas');p.pointer('pointerdown',100,90,{buttons:1});p.pointer('pointermove',102,91,{buttons:1});p.pointer('pointerup',102,91);
    p.pointer('pointermove',292,90);p.pointer('pointermove',300,90);p.pointer('pointermove',492,126);p.pointer('pointermove',500,126);p.pointer('pointerdown',500,126,{buttons:1});p.pointer('pointerup',500,126);
    p.tick(600);p.flush();chooseMenu(p,5);p.tick(600);p.flush();finishThird(p);const first=p.saved()[0].targets[0];assert.equal(first.metrics.stp_menu_horizontal_trace_valid,true);assert.equal(first.metrics.stp_menu_horizontal_path_efficiency,1);
});
test('contact-only Menu input remains unavailable; held input after the first boundary stays invalid',()=>{
    const p=page('menu-canvas');
    const touch=depth=>{const {MENU_PATH}=p.win.SurfaceInputsMenuTasks,tops=[0,72,72,108,180];for(let l=0;l<depth;l++){const x=l*200+100,y=tops[l]+MENU_PATH[l]*36+18;p.pointer('pointerdown',x,y,{buttons:1,pointerType:'touch'});p.pointer('pointerup',x,y,{pointerType:'touch'});}};
    touch(3);p.tick(600);p.flush();touch(5);p.tick(600);p.flush();touch(5);p.tick(600);p.flush();
    for(const row of p.saved()[0].targets){assert.equal(row.trace_valid,false);assert.equal(row.metrics.stp_menu_horizontal_trace_valid,false);assert.equal(row.metrics.stp_menu_horizontal_actual_distance_px,null);assert.equal(row.metrics.stp_menu_horizontal_path_efficiency,null);}
    const q=page('menu-canvas');q.pointer('pointermove',100,90);q.pointer('pointermove',300,90);q.pointer('pointerdown',300,90,{buttons:1});q.pointer('pointermove',302,91,{buttons:1});q.pointer('pointerup',302,91);q.pointer('pointermove',500,126);q.pointer('pointerdown',500,126,{buttons:1});q.pointer('pointerup',500,126);q.tick(600);q.flush();chooseMenu(q,5);q.tick(600);q.flush();finishThird(q);
    const first=q.saved()[0].targets[0];assert.equal(first.metrics.stp_menu_horizontal_path_efficiency,null);assert.equal(first.metrics.stp_menu_horizontal_unavailable_reason,'button_held');
});
function finishThird(p){assert.equal(p.win.testMenuModel.targetIndex,2);chooseMenu(p,5);p.tick(600);p.flush();}
test('Menu removes brand/button/counters from the DOM and reserves canonical layout with task-specific CSS',()=>{
    const html=fs.readFileSync(path.join(__dirname,'../touchpad/menu.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../touchpad/menu-auto.css'),'utf8');
    for(const old of ['class="brand"','id="menu-button"','id="counts"','Open menu</button>'])assert(!html.includes(old));assert(html.includes('id="trial">Path 1 of 3'));assert(html.includes('id="menu-complete-toast"'));assert(html.includes('menu-auto.css?v=menu-auto-1'));assert(css.includes('min-height:38px'));assert(css.includes('min-height:78px'));
});
