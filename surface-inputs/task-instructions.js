/* Common task-entry page. Reading instructions never starts task measurement. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root && root.document) root.SurfaceInputsTaskInstructions = api.mount(root);
})(typeof window === 'undefined' ? null : window, function () {
    'use strict';
    function mount(win) {
        const doc = win.document;
        let current = null;
        function open(config) {
            if (!config || typeof config.task !== 'string' || !config.title || !Array.isArray(config.content) || !config.content.length || config.content.some(node => !node)) throw new Error('Task instructions are unavailable. Reload the page.');
            if (current) return current.api;
            const page = doc.createElement('section');
            page.id = 'task-instructions';
            page.setAttribute('aria-labelledby', 'task-instructions-title');
            const panel = doc.createElement('div'); panel.className = 'task-instructions-panel';
            const title = doc.createElement('h1'); title.id = 'task-instructions-title'; title.textContent = config.title;
            const content = doc.createElement('div'); content.id = 'task-instructions-content';
            for (const node of config.content) { node.hidden = false; content.appendChild(node); }
            const identity = doc.createElement('div'); identity.className = 'task-instructions-identity';
            for (const node of config.identity || []) if (node) identity.appendChild(node);
            const status = doc.createElement('p'); status.id = 'task-instructions-status'; status.setAttribute('role', 'alert'); status.hidden = true;
            const actions = doc.createElement('div'); actions.className = 'task-instructions-actions';
            const start = doc.createElement('button'); start.id = 'task-instructions-start'; start.type = 'button'; start.textContent = 'Start';
            const home = doc.createElement('a'); home.textContent = 'Home';
            const env = win.location.pathname.split('/')[1];
            home.href = new URL('/' + env + '/index.html', win.location.origin).href;
            actions.appendChild(start); actions.appendChild(home);
            panel.appendChild(title); panel.appendChild(content); panel.appendChild(identity); panel.appendChild(status); panel.appendChild(actions); page.appendChild(panel);
            doc.body.appendChild(page);
            const flow = win.SurfaceInputsDogfood;
            const phase = flow && flow.isGuided() && flow.phase ? flow.phase(config.task) : null;
            let started = ['feedback', 'sent', 'sent_wait_ack'].includes(phase), starting = false, cancelled = false;
            let background = [];
            const controller = {task:config.task, api:{started:()=>started && !cancelled, cancel:()=>{cancelled=true;start.disabled=true;}}};
            current = controller;
            function revealTask() {
                page.hidden = true;
                background.forEach(([element, inert]) => { element.inert = inert; }); background = [];
                doc.documentElement.classList.remove('task-instructions-pending');
            }
            if (started) revealTask();
            else {
                doc.documentElement.classList.add('task-instructions-pending');
                background = Array.from(doc.body.children).filter(element => element !== page && element.id !== 'dogfood-utilities' && element.id !== 'si-transport-status').map(element => [element, element.inert]);
                background.forEach(([element]) => { element.inert = true; });
                start.focus();
            }
            async function begin() {
                if (started || starting || cancelled) return;
                starting = true; start.disabled = true; status.textContent = ''; status.hidden = true;
                try {
                    const ready = config.canStart ? await config.canStart() : true;
                    if (cancelled || current !== controller) return;
                    if (ready === false) throw new Error('The task is not ready. Check the setup and try Start again.');
                    const launched = config.onStart ? await config.onStart() : true;
                    if (cancelled || current !== controller) return;
                    if (launched === false) throw new Error('The task could not start. Check the setup and try Start again.');
                    started = true; revealTask();
                    if (config.focus) config.focus();
                } catch (error) {
                    if (!cancelled) { status.textContent = error.message || 'Could not start this task. Try again.'; status.hidden = false; }
                } finally {
                    starting = false; if (!started && !cancelled) start.disabled = false;
                }
            }
            start.addEventListener('click', begin);
            win.addEventListener('dogfood-task-abort', controller.api.cancel);
            win.addEventListener('pagehide', controller.api.cancel);
            return controller.api;
        }
        // Register before task engines: even queued input during setup stays outside measurement.
        const guard = event => {
            const required = doc.documentElement && doc.documentElement.hasAttribute('data-task-instruction-pages');
            if (!required || (current && current.api.started())) return;
            const page = doc.getElementById('task-instructions');
            const utility = doc.getElementById('dogfood-utilities');
            const transportStatus = doc.getElementById('si-transport-status');
            if ((page && page.contains(event.target)) || (utility && utility.contains(event.target)) || (transportStatus && transportStatus.contains(event.target))) return;
            event.preventDefault(); event.stopImmediatePropagation();
        };
        for (const type of ['keydown', 'beforeinput', 'input', 'paste', 'compositionstart', 'compositionupdate', 'compositionend', 'pointerdown', 'pointerup', 'pointermove', 'click', 'wheel']) win.addEventListener(type, guard, true);
        return {open};
    }
    return {mount};
});
