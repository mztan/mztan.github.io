/* Single-hand typing uses the existing typing engine and a distinct task profile. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.SurfaceInputsSingleHand = api;
})(typeof window === 'undefined' ? null : window, function () {
    'use strict';
    const id = 'keyboard_single_hand';
    const stage = 'single_hand';
    const promptsPerHand = 5;
    const hands = ['left', 'right'];
    const promptCount = promptsPerHand * hands.length;
    const handAt = index => index >= 0 && index < promptCount ? hands[Math.floor(index / promptsPerHand)] : undefined;
    // One-based lines from the existing natural-language-punct pool. Keep IDs
    // distinct from those for the previous synthetic prompts.
    const poolLines = Object.freeze({
        left: Object.freeze([140, 55, 15, 3, 156, 74, 163, 73, 38, 39, 147, 76]),
        right: Object.freeze([177, 146, 134, 107, 169, 130, 6, 139, 172, 7, 173, 106])
    });
    const candidates = Object.freeze(hands.flatMap(hand => poolLines[hand].map(line => Object.freeze({
        hand, line, id: `single_hand_${hand}_punc_${line}`
    }))));
    function readTrials(poolText) {
        const lines = poolText.split(/\r?\n/);
        const selected = candidates.map(trial => ({...trial, text:lines[trial.line - 1]?.trim()}));
        if (selected.some(({text}) => !text || !/^[\x20-\x7e]+$/.test(text) || text.length > 509) ||
            new Set(selected.map(trial => trial.text)).size !== candidates.length) {
            throw new Error('Single-hand prompts are missing or invalid. Reload to try again.');
        }
        return selected;
    }
    function sampleTrials(selected, random = Math.random) {
        return hands.flatMap(hand => {
            const block = selected.filter(trial => trial.hand === hand);
            for (let i = block.length - 1; i > 0; i--) {
                const j = Math.floor(random() * (i + 1));
                [block[i], block[j]] = [block[j], block[i]];
            }
            return block.slice(0, promptsPerHand);
        });
    }
    const profile = Object.freeze({
        id, stage, title:'Single-hand typing', promptCount, handAt,
        dataset:'natural-language-punct',
        instructions:'Type the first five prompts using only your left hand, then switch to your right hand for the last five. Use that hand for all keys, including Shift and Enter. The hand cue updates when it is time to switch.',
        parameters:Object.freeze({setting_preset:'df', num_prompts:String(promptCount), dataset:'natural-language-punct', input_type:'physical-keyboard', detailedLog:'false'})
    });
    function updateCue(doc, trial) {
        const cue = doc.getElementById('single-hand-cue');
        if (!cue) return;
        cue.hidden = !trial;
        if (!trial) return;
        cue.dataset.hand = trial.hand;
        const label = trial.hand === 'left' ? 'Left hand only' : 'Right hand only';
        const text = doc.getElementById('single-hand-label');
        if (text.textContent !== label) text.textContent = label;
    }
    function createHandToast(win) {
        const toast = win.document.getElementById('single-hand-toast');
        const label = win.document.getElementById('single-hand-toast-label');
        let timer = null;
        function hide() {
            if (timer !== null) win.clearTimeout(timer);
            timer = null;
            toast.hidden = true;
        }
        function showAt(index) {
            const hand = handAt(index);
            if (!hand || hand === handAt(index - 1)) return;
            hide();
            toast.dataset.hand = hand;
            label.textContent = hand === 'left' ? 'Use your left hand only' : 'Use your right hand only';
            toast.hidden = false;
            toast.getAnimations?.().forEach(animation => { animation.currentTime = 0; });
            timer = win.setTimeout(hide, 3000);
        }
        win.addEventListener('dogfood-task-abort', hide);
        win.addEventListener('pagehide', hide);
        return {showAt, hide};
    }
    return {profile, readTrials, sampleTrials, updateCue, createHandToast};
});
