# Single-hand typing

New DEV dogfooding runs use **Single-hand typing** in the fourth slot. The three core tasks and Menu keep their existing order. Hunt-and-peck is not offered in new runs; a saved run from the previous flow keeps its original fourth task and telemetry identity.

## Prompt and hand cues

The opening page asks for five left-hand prompts followed by five right-hand prompts. The same hand should be used for Shift and Enter. The playfield uses the existing Typing layout, capture and scoring. A mirrored hand icon and a text label show which hand to use. The cue switches on prompt 6 and is hidden after prompt 10. No sensor determines or enforces which hand was actually used.

The fixed ASCII prompts cover the opposite-hand side of a standard US QWERTY layout in each block, including lowercase and uppercase letters, digits, base punctuation and shifted symbols. `keyboard/single-hand-task.js` owns the ordered corpus and `tests/single-hand.test.js` checks coverage. The two blocks are not a counterbalanced experiment.

## Results and telemetry

- Task ID: `keyboard_single_hand`. Guided context suffix: `_single_hand`.
- Each completed prompt produces the existing Keyboard intent payload with stable `prompt_id` `single_hand_left_1` through `single_hand_right_5`. The typed fields and `details` allowlist are unchanged. The paired v2 Arcade `uxr_result` uses the same task ID and prompt ID; `details.requested_hand` is `left` or `right`. This is the instruction shown, not a measurement of the hand used.
- One task-level rating and comment are submitted under the same task ID, without attributing them to a particular hand. Native runs require v2 before input, retain results across delivery retries, and wait for native sink acceptance before guided progression. Browser-only runs retain the new task's results and feedback locally. No new Forms endpoint, old Forms mapping, or native schema is reused or changed.
- Saved complete runs reopen feedback without replaying any prompt. An interrupted, incomplete guided task does not silently restart within the same run ID; start a fresh run to repeat it. DEV Skip does not fabricate any result.

## Verification

Run the Node suites and `scripts/verify-environments.py`. The offline Chromium test in `tests/single-hand-browser.cjs` intercepts every request and uses a fake v2 port for the native path. It covers left to right switching, prompt and viewport fit, feedback restoration, and no stale typing or feedback controls on Menu entry. Physical typing, native gaze and warehouse receipt require separate device verification.

```sh
node surface-inputs-dev/tests/single-hand-browser.cjs
```

Use a local Playwright install with Chromium. `ARCADE_PLAYWRIGHT_MODULE` and
`ARCADE_CHROMIUM` may point to an existing installation for local verification.
