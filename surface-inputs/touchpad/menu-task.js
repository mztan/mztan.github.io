/* Cascading-menu task page. Hover navigates submenus; a tap/click selects; a click on empty
 * space dismisses. Direct touch or pen invalidates the cursor trace, as in the native task. */
(function (win) {
    'use strict';
    const { MENU_LABELS, MENU_PATH, MENU_TASK_DEPTHS, MenuTrials } = win.SurfaceInputsMenuTasks;
    const doc = win.document;
    const canvas = doc.getElementById('menu-canvas');
    const ctx = canvas.getContext('2d');
    const TOAST_MS=600;
    const toast=doc.getElementById('menu-complete-toast');
    const retry=doc.getElementById('menu-resume');
    const openingRequired=!!(doc.documentElement&&doc.documentElement.hasAttribute&&doc.documentElement.hasAttribute('data-task-instruction-pages'));
    let openingPage=null;
    const openingStarted=()=>!openingRequired||!!(openingPage&&openingPage.started());
    const TAP_SLOP_PX = 8;
    const ITEM_FILL = 'rgb(245, 247, 250)', PATH_FILL = 'rgb(205, 209, 215)', HOVER_FILL = 'rgb(194, 222, 255)';
    const now = () => win.performance.now();
    let width = 0, height = 0, hovered = null, pressed = null, down = null, tap = false, finished = false, frame = 0, aborted = false, transitioning=false, transitionTimer=null, pendingVisibleAction=null, waitingRetry=false;
    const activeFlow=()=>!win.SurfaceInputsDogfood||!win.SurfaceInputsDogfood.isGuided()||win.SurfaceInputsDogfood.active('menu');
    const horizontalResults=[];
    let horizontal=null;
    const horizontalMetrics=()=>horizontal?horizontal.metrics():new win.SurfaceInputsMenuHorizontal.MenuHorizontalTravel(width,state.depth).metrics();
    function enrichedRows(at){return state.targetResults(at).map((row,index)=>Object.freeze({...row,metrics:Object.freeze({...row.metrics,...horizontalResults[index]})}));}

    const state = new MenuTrials(at => {
        horizontalResults[state.targetIndex]=horizontalMetrics();
        finished = true;
        showComplete(at,true);
    }, MENU_TASK_DEPTHS);

    const rowHeight = () => Math.min(36, height / 10);
    const columnWidth = () => width / 5;
    function itemBounds(level, item) {
        const parentTop = level === 0 ? 0 : itemBounds(level - 1, MENU_PATH[level - 1]).top;
        const top = Math.min(parentTop, height - MENU_LABELS[level].length * rowHeight());
        return { left: level * columnWidth(), top: top + item * rowHeight(), right: (level + 1) * columnWidth(),
            bottom: top + (item + 1) * rowHeight() };
    }
    function hit(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        for (let level = 0; level < state.visibleLevels; level++) {
            for (let item = 0; item < MENU_LABELS[level].length; item++) {
                const b = itemBounds(level, item);
                if (x >= b.left && x < b.right && y >= b.top && y < b.bottom) return { level, item };
            }
        }
        return null;
    }
    const same = (a, b) => (a === null && b === null) || (a !== null && b !== null && a.level === b.level && a.item === b.item);

    function draw() {
        frame = 0;
        if(aborted)return;
        const dpr = win.devicePixelRatio || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = 'rgb(25, 30, 38)';
        ctx.fillRect(0, 0, width, height);
        ctx.font = '14px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
        ctx.textBaseline = 'middle';
        for (let level = 0; level < state.visibleLevels; level++) {
            for (let item = 0; item < MENU_LABELS[level].length; item++) {
                const b = itemBounds(level, item);
                // Visual aid: the requested path is shaded light gray; hover stays blue on top.
                const onPath = item === MENU_PATH[level] && level < state.depth;
                ctx.fillStyle = same(hovered, { level, item }) ? HOVER_FILL : onPath ? PATH_FILL : ITEM_FILL;
                ctx.fillRect(b.left + 1, b.top + 1, b.right - b.left - 2, b.bottom - b.top - 2);
                ctx.save();
                ctx.beginPath(); ctx.rect(b.left, b.top, b.right - b.left, b.bottom - b.top); ctx.clip();
                ctx.fillStyle = 'rgb(25, 30, 38)';
                const mid = (b.top + b.bottom) / 2;
                ctx.fillText(MENU_LABELS[level][item], b.left + 10, mid);
                if (item === MENU_PATH[level] && level < state.depth - 1) ctx.fillText('›', b.right - 16, mid);
                ctx.restore();
            }
        }
        render();
    }
    function render() {
        doc.getElementById('requested-path').textContent = state.requestedPath;
        const feedback=state.feedback;
        doc.getElementById('status').textContent = feedback==='Different option selected. Reopen the menu and try again.'
            ? 'Different option selected. Try the requested path again.'
            : feedback==='Menu closed. Reopen it to continue.' ? 'Menu reopened. Continue along the requested path.'
            : feedback==='Open the menu to begin.' ? (transitioning?'Preparing the next path…':'Ready to follow the requested path.') : feedback;
        doc.getElementById('trial').textContent = 'Path ' + (state.targetIndex + 1) + ' of ' + state.depths.length;
    }
    const redraw = () => { if (!frame) frame = win.requestAnimationFrame(draw); };

    function resize() {
        const rect = canvas.getBoundingClientRect(), dpr = win.devicePixelRatio || 1;
        if(horizontal&&(rect.width!==width||rect.height!==height))horizontal.invalidate('geometry_changed');
        width = rect.width; height = rect.height;
        canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
        draw();
    }
    function local(event) {
        const rect = canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    // Events older than the trial start or from the future (clock skew) invalidate the trace.
    function stale(event) {
        const t = now();
        return event.timeStamp > t + 1 || event.timeStamp < (state.startedAtMs === null ? t : state.startedAtMs) - 1;
    }
    function interrupt(reason='interrupted') { tap = false; state.interrupt();if(horizontal){if(reason==='stale_time')horizontal.invalidate(reason);else horizontal.discontinuity(reason);}redraw(); }

    canvas.addEventListener('pointermove', event => {
        if (finished || transitioning || !openingStarted()) return;
        if (stale(event)) { interrupt('stale_time'); return; }
        const p = local(event);
        if (down && Math.hypot(p.x - down.x, p.y - down.y) > TAP_SLOP_PX) tap = false;
        // Hover only: the native task measures motion with no button held.
        if (event.pointerType !== 'mouse' || event.buttons !== 0) {if(horizontal)horizontal.discontinuity(event.pointerType!=='mouse'?'non_mouse_input':'button_held');return;}
        const t = now();
        if(horizontal)horizontal.sample(p.x,t,state.visibleLevels,p.y);
        state.move(p.x, p.y, t);
        hovered = hit(p.x, p.y);
        if (hovered) state.hover(hovered.level, hovered.item, t);
        if(horizontal)horizontal.visibility(state.visibleLevels);
        redraw();
    });
    canvas.addEventListener('pointerdown', event => {
        if (finished || transitioning || !openingStarted()) return;
        if (stale(event)) { interrupt('stale_time'); return; }
        if (!event.isPrimary) { tap = false; return; }
        if (event.button !== 0) return;
        down = local(event);
        pressed = hit(down.x, down.y);
        tap = true;
        if (event.pointerType !== 'mouse') {state.interrupt();if(horizontal)horizontal.discontinuity('non_mouse_input');}
        redraw();
    });
    canvas.addEventListener('pointercancel', () => { tap = false; down = null;if(horizontal)horizontal.discontinuity('pointer_cancelled'); });
    canvas.addEventListener('pointerup', event => {
        if (finished || transitioning || !openingStarted() || !event.isPrimary || event.button !== 0) return;
        if (stale(event)) { interrupt('stale_time'); return; }
        const p = local(event);
        if (tap && same(hit(p.x, p.y), pressed)) {
            const t = now();
            const resolved=state.resolved;
            if (pressed) state.select(pressed.level, pressed.item, t); else state.dismiss(t);
            if(horizontal){
                if(event.pointerType==='mouse'&&pressed&&pressed.level===0&&pressed.item===MENU_PATH[0]&&state.visibleLevels>=2)horizontal.anchor(p.x,t,state.visibleLevels,p.y);
                if(!resolved&&state.resolved)horizontalResults[state.targetIndex]=horizontalMetrics();
                if(state.visibleLevels===0&&!state.resolved)horizontal.discontinuity(pressed?'wrong_selection':'menu_dismissed');
                horizontal.visibility(state.visibleLevels);
            }
            if(!resolved&&state.resolved&&!state.allCompleted)showComplete(t,false);
            else if(state.visibleLevels===0&&!state.resolved)reopenRoot(t);
            hovered = hit(p.x, p.y);
        }
        tap = false; down = null;
        redraw();
    });
    canvas.addEventListener('pointerleave', () => { hovered = null; state.interrupt();if(horizontal)horizontal.discontinuity('pointer_left');redraw(); });
    win.addEventListener('blur', () => interrupt('focus_lost'));
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) interrupt('document_hidden'); });

    function startPath(fromOpening=false) {
        if((!fromOpening&&!openingStarted())||finished||aborted||!activeFlow())return false;
        win.SurfaceInputsPathResults.canBegin();
        if(!horizontal){
            const range=level=>({top:itemBounds(level,0).top,bottom:itemBounds(level,MENU_LABELS[level].length-1).bottom});
            horizontal=new win.SurfaceInputsMenuHorizontal.MenuHorizontalTravel(width,state.depth,{first:range(1),last:range(state.depth-1)});
        }
        horizontal.discontinuity('menu_reopened');
        state.open(now());hovered=null;draw();
        return true;
    }
    function reopenRoot(at) {
        if(finished||transitioning||aborted||!activeFlow())return;
        const feedback=state.feedback;
        state.open(at);state.feedback=feedback;hovered=null;
        if(horizontal)horizontal.visibility(state.visibleLevels);
    }
    function showComplete(at,final) {
        if(transitioning||aborted)return;
        transitioning=true;tap=false;down=null;
        toast.hidden=false;
        transitionTimer=win.setTimeout(()=>{
            transitionTimer=null;
            const continueTask=()=>{
                if(aborted||!activeFlow())return;
                if(doc.hidden){pendingVisibleAction=continueTask;return;}
                pendingVisibleAction=null;toast.hidden=true;
                if(final){transitioning=false;win.SurfaceInputsPathResults.complete('stp_cascading_menu','Menus',enrichedRows(at));return;}
                state.next();horizontal=null;hovered=null;render();
                // Lay out the next cue before creating its geometry-dependent accumulator.
                const openNext=()=>{
                    if(aborted||!activeFlow())return;
                    if(doc.hidden){pendingVisibleAction=openNext;return;}
                    pendingVisibleAction=null;resize();waitingRetry=true;resumePath();
                };
                frame=win.requestAnimationFrame(()=>{frame=0;openNext();});
            };
            continueTask();
        },TOAST_MS);
    }
    function resumePath() {
        if(!waitingRetry||aborted||!activeFlow()||doc.hidden)return;
        try{
            win.SurfaceInputsPathResults.canBegin();
            retry.hidden=true;render();resize();
            if(!startPath())return;
            waitingRetry=false;transitioning=false;
        }catch(error){
            transitioning=true;retry.hidden=false;
            doc.getElementById('status').textContent=error.message+' The next path is not timed until it can start. Retry when ready.';
        }
    }
    retry.addEventListener('click',resumePath);
    win.addEventListener('surface-inputs-ack',resumePath);
    win.addEventListener('surface-inputs-capabilities',resumePath);
    function cancelTask() {
        tap=false;down=null;state.interrupt();aborted=true;finished=true;transitioning=false;
        if(transitionTimer!==null){win.clearTimeout(transitionTimer);transitionTimer=null;}
        if(frame){win.cancelAnimationFrame(frame);frame=0;}
        toast.hidden=true;pendingVisibleAction=null;waitingRetry=false;retry.hidden=true;
    }
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&pendingVisibleAction)pendingVisibleAction();});
    win.addEventListener('dogfood-task-abort',cancelTask);
    win.addEventListener('pagehide',cancelTask);
    win.addEventListener('dogfood-menu-restored',()=>{
        finished=true;transitioning=false;toast.hidden=true;pendingVisibleAction=null;waitingRetry=false;retry.hidden=true;
        if(transitionTimer!==null){win.clearTimeout(transitionTimer);transitionTimer=null;}
        if(frame){win.cancelAnimationFrame(frame);frame=0;}
    });
    win.addEventListener('surface-inputs-mode',()=>{if(state.startedAtMs!==null&&!state.allCompleted&&win.SurfaceInputsPathResults.interruptedByNativeMode()){interrupt();finished=true;transitioning=true;doc.getElementById('status').textContent='Native mode connected during this browser task. Reload and wait for v2 before starting Menu.';}});
    new win.ResizeObserver(resize).observe(canvas);
    resize();
    if(openingRequired){
        try{
            const api=win.SurfaceInputsTaskInstructions;
            if(!api||typeof api.open!=='function')throw new Error('Task instructions could not load. Reload or return to the main page.');
            const copy=doc.createElement('p');copy.id='menu-opening-instructions';copy.className='instructions';copy.textContent='Use the touchpad to follow the gray menu path. Hover over a gray item to open the next menu, then click the final item. Complete all three paths.';
            const hint=doc.querySelector('.prompt .hint');
            if(hint){hint.style.visibility='hidden';hint.setAttribute('aria-hidden','true');}
            const flow=win.SurfaceInputsDogfood,identity=[];
            if(!flow||!flow.isGuided()){const group=doc.getElementById('menu-participant-group');if(group)identity.push(group);}
            openingPage=api.open({task:'menu',title:'Menu',content:[copy],identity,
                canStart(){if(finished||aborted||!activeFlow())throw new Error('Menu is no longer the active task.');return win.SurfaceInputsPathResults.canBegin();},
                onStart(){return startPath(true);},focus(){const active=doc.activeElement;if(active&&typeof active.blur==='function')active.blur();}});
        }catch(error){
            finished=true;
            let failure=doc.getElementById('task-instructions');if(!failure){failure=doc.createElement('section');failure.id='task-instructions';doc.body.appendChild(failure);}
            const message=doc.createElement('p');message.textContent=error.message;message.setAttribute('role','alert');
            const home=doc.createElement('a');home.href='../index.html';home.textContent='Home';failure.appendChild(message);failure.appendChild(home);
        }
    }else{try{startPath(true);}catch(error){doc.getElementById('status').textContent=error.message;}}
})(window);
