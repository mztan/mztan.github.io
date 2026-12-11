/* Single-hand typing uses the existing typing engine and a distinct task profile. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.SurfaceInputsSingleHand = api;
})(typeof window === 'undefined' ? null : window, function () {
    'use strict';
    const id = 'keyboard_single_hand';
    const stage = 'single_hand';
    // One-based lines from the existing natural-language-punct pool. Keep IDs
    // distinct from those for the previous synthetic prompts.
    const poolLines = Object.freeze({
        left: Object.freeze([140, 55, 15, 3, 156]),
        right: Object.freeze([177, 146, 134, 107, 169])
    });
    const trials = Object.freeze(['left', 'right'].flatMap(hand => poolLines[hand].map(line => Object.freeze({
        hand, line, id: `single_hand_${hand}_punc_${line}`
    }))));
    function readTrials(poolText) {
        const lines = poolText.split(/\r?\n/);
        const selected = trials.map(trial => ({...trial, text:lines[trial.line - 1]?.trim()}));
        if (selected.some(({text}) => !text || !/^[\x20-\x7e]+$/.test(text) || text.length > 509) ||
            new Set(selected.map(trial => trial.text)).size !== trials.length) {
            throw new Error('Single-hand prompts are missing or invalid. Reload to try again.');
        }
        return selected;
    }
    function shuffledBlocks(selected, random = Math.random) {
        return ['left', 'right'].flatMap(hand => {
            const block = selected.filter(trial => trial.hand === hand);
            for (let i = block.length - 1; i > 0; i--) {
                const j = Math.floor(random() * (i + 1));
                [block[i], block[j]] = [block[j], block[i]];
            }
            return block;
        });
    }
    const profile = Object.freeze({
        id, stage, title:'Single-hand typing', promptCount:trials.length,
        dataset:'natural-language-punct', trials,
        instructions:'Type the first five prompts using only your left hand, then switch to your right hand for the last five. Use that hand for all keys, including Shift and Enter. The hand cue updates when it is time to switch.',
        parameters:Object.freeze({setting_preset:'df', num_prompts:'10', dataset:'natural-language-punct', input_type:'physical-keyboard', detailedLog:'false'})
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
    return {profile, readTrials, shuffledBlocks, updateCue};
});
