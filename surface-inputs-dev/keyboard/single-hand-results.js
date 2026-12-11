/* Dedicated retained results for Single-hand typing. Browser runs remain local. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.SurfaceInputsSingleHandResults = api;
})(typeof window === 'undefined' ? null : window, function () {
    'use strict';
    const KEY = 'surface-inputs-dev-single-hand-runs-v1';
    const LIMIT = 50;
    function create(win, profile) {
        const flow = win.SurfaceInputsDogfood, sdk = win.SurfaceInputsTransport, storage = win.localStorage;
        const guided = () => !!(flow && flow.isGuided());
        const active = () => !guided() || flow.active(profile.stage);
        let run = null, aborted = false, receiptSaveFailed = false;
        function list() {
            const value = JSON.parse(storage.getItem(KEY) || '[]');
            if (!Array.isArray(value)) throw new Error('Saved single-hand results are invalid. Do not overwrite them.');
            return value;
        }
        function keep(value) {
            const rows = list(), index = rows.findIndex(row => row.id === value.id);
            if (index === -1) {
                if (rows.length >= LIMIT) throw new Error('Saved single-hand results are full.');
                rows.push(value);
            } else rows[index] = value;
            storage.setItem(KEY, JSON.stringify(rows));
            run = value;
        }
        function canBegin() {
            if (aborted || !active()) throw new Error('Single-hand typing is not active.');
            if (run && run.prompts.length === profile.promptCount) throw new Error('This task is complete. Finish the saved feedback.');
            if (!run && guided() && flow.phase(profile.stage) === 'running') throw new Error('This interrupted task cannot resume. Start a new run; saved results are retained.');
            if (run && run.native !== sdk.usesNative()) throw new Error('Delivery mode changed. Start a new run.');
            if (sdk.usesNative()) sdk.requireV2();
            if (!run && list().length >= LIMIT) throw new Error('Saved single-hand results are full.');
            const key = KEY + ':probe'; storage.setItem(key, '1'); storage.removeItem(key);
            return true;
        }
        function begin() {
            canBegin();
            if (!run) {
                const id = guided() ? flow.context(profile.stage) : sdk.newObservationId();
                keep({id, native:sdk.usesNative(), prompts:[]});
                if (guided() && !flow.begin(profile.stage, true)) {run=null;throw new Error('Wait for pending delivery, then retry Start.');}
            }
            return run.id;
        }
        function stagePrompt(snapshot) {
            if (!run || run.id !== snapshot.context || aborted || !active()) throw new Error('No matching active single-hand task.');
            const existing = run.prompts.find(prompt => prompt.id === snapshot.id);
            const payload = {id:snapshot.id, requested_hand:snapshot.requested_hand, observation:snapshot.observation, result:snapshot.result};
            if (existing) {
                const {wire, accepted, ...previous} = existing;
                if (JSON.stringify(previous) !== JSON.stringify(payload)) throw new Error('Retained prompt is immutable.');
                return;
            }
            if (profile.trials[run.prompts.length]?.hand !== payload.requested_hand) throw new Error('Unexpected single-hand prompt order.');
            keep({...run,prompts:[...run.prompts,{...payload,wire:null,accepted:[]}]});
        }
        function stageNativePrompt(id, keyboard, arcade) {
            const entry = run?.prompts.find(prompt => prompt.id === id);
            if (!entry || aborted || !active()) throw new Error('Single-hand prompt is not retained.');
            const wire = {keyboard, arcade};
            if (entry.wire && JSON.stringify(entry.wire) !== JSON.stringify(wire)) throw new Error('Retained native prompt is immutable.');
            if (!entry.wire) keep({...run,prompts:run.prompts.map(prompt => prompt.id === id ? {...prompt,wire} : prompt)});
        }
        function ready() {
            return !!(run && !receiptSaveFailed && run.prompts.length === profile.promptCount &&
                (!run.native || run.prompts.every(row => row.wire && row.accepted.length === 2)));
        }
        function retry() {
            if (!run || aborted || !active()) throw new Error('No active single-hand task to retry.');
            keep(run); receiptSaveFailed=false;
            if (run.native) {
                sdk.requireV2(); sdk.retryPending();
                for (const {wire, accepted} of run.prompts) {
                    if (!wire) continue;
                    if (!accepted.includes(wire.keyboard.id)) sdk.submitKeyboard(wire.keyboard);
                    if (!accepted.includes(wire.arcade.id)) sdk.submitArcadeEvent(wire.arcade);
                }
            }
            if (flow) flow.signalCompletion();
        }
        if (guided() && active()) {
            const saved = list().find(row => row.id === flow.context(profile.stage));
            if (saved?.prompts.length === profile.promptCount && ['feedback','sent','sent_wait_ack'].includes(flow.phase(profile.stage))) run=saved;
            flow.registerCompletionGate(profile.stage,{ready,retry});
        }
        win.addEventListener('surface-inputs-ack', ({detail}) => {
            if (!run || detail?.status !== 'accepted') return;
            const row = run.prompts.find(prompt => prompt.wire && [prompt.wire.keyboard.id,prompt.wire.arcade.id].includes(detail.id));
            if (!row || row.accepted.includes(detail.id)) return;
            const next = {...run,prompts:run.prompts.map(prompt => prompt === row ? {...row,accepted:[...row.accepted,detail.id]} : prompt)};
            try {keep(next); receiptSaveFailed=false;}
            catch (_) {run=next; receiptSaveFailed=true;}
            if (flow) flow.signalCompletion();
        });
        win.addEventListener('dogfood-task-abort',()=>{aborted=true;});
        return {canBegin,begin,stagePrompt,stageNativePrompt,ready,retry,commitPrompt(){}, reset(){if(!guided())run=null;}};
    }
    return {create,storageKey:KEY};
});
