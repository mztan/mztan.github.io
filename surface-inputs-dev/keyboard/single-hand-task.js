/* Single-hand typing uses the existing typing engine and a distinct task profile. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.SurfaceInputsSingleHand = api;
})(typeof window === 'undefined' ? null : window, function () {
    'use strict';
    const id = 'keyboard_single_hand';
    const stage = 'single_hand';
    const prompts = Object.freeze({
        left: Object.freeze([
            'You join Kim on Monday.',
            'Pick up my notebook; open it!',
            'JULY: KIM, HOP IN. Jim, will you help?',
            'Type 67890 and ^&*().',
            'Copy -_=+ []{} \\| ;: \'" ,< .> /?.'
        ]),
        right: Object.freeze([
            'Zara waved at Fred by the cafe.',
            'Greg texted: "Grab a red bag!"',
            'Xavier saw Vera cross the zebra path.',
            'Type 12345 and !@#$%.',
            'Copy `~; qwert asdfg zxcvb, then QWERT ASDFG ZXCVB.'
        ])
    });
    const trials = Object.freeze(['left', 'right'].flatMap(hand => prompts[hand].map((text, index) => Object.freeze({
        text, hand, id: `single_hand_${hand}_${index + 1}`
    }))));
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
    return {profile, updateCue};
});
