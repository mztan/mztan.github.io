# Single-hand typing

New DEV dogfooding runs use **Single-hand typing** in the fourth slot. The three core tasks and Menu keep their existing order. Hunt-and-peck is not offered in new runs; a saved run from the previous flow keeps its original fourth task and telemetry identity.

## Prompt and hand cues

The opening page asks for five left-hand prompts followed by five right-hand prompts. The same hand should be used for Shift and Enter. The playfield uses the existing Typing layout, capture and scoring. A mirrored hand icon and a text label show which hand to use. The cue switches on prompt 6 and is hidden after prompt 10. A large toast reminds the participant to use only their left hand on prompt 1 and only their right hand on prompt 6. The toast covers the prompt area and uses a mirrored hand icon to show the requested hand. It slides and fades in and out over three seconds, stays still for reduced-motion users, and never takes focus from the typing field. It clears immediately on advance or exit. No sensor determines or enforces which hand was actually used.

The task loads 12 existing candidates per hand from `keyboard/prompts/nat_lang_with_cap_punc.txt`. On entry it independently samples five from each pool without replacement and shows them in the drawn order. Each prompt favors opposite-side US QWERTY keys and includes shifted and unshifted characters. Left hand always goes first. This is not full physical-key coverage or a counterbalanced study.

| Left-hand candidates | Right-hand candidates |
| --- | --- |
| I'm always happy to help you. | What a great trip that was. |
| Hold on, just a moment. | Have a great rest of your day! |
| I'll call you later, okay? | We made it, great teamwork! |
| Okay, got it, no problem. | It's freezing cold out here now. |
| I'll cook something quick, don't worry. | We just missed the exit, sorry. |
| Sure, I'd love to join you. | Are we all set to begin? |
| I'll pick you up at seven. | Take care, be careful now. |
| Do you want to join me? | Feel free to reach out again. |
| Possibly, it could happen now. | The traffic is terrible right now. |
| Probably, it will happen now. | Get well soon, feel better. |
| Good morning, how did you sleep? | We should take a different route. |
| Can you help me with this? | What a beautiful day outside, wow! |

## Results and telemetry

- Task ID: `keyboard_single_hand`. Guided context suffix: `_single_hand`.
- Each completed prompt produces the existing Keyboard intent payload with stable `prompt_id` `single_hand_<hand>_punc_<corpus line>` (unchanged by shuffle). The typed fields and `details` allowlist are unchanged. The paired v2 Arcade `uxr_result` uses the same task ID and prompt ID; `details.requested_hand` is `left` or `right`. This is the instruction shown, not a measurement of the hand used.
- One task-level rating and comment are submitted under the same task ID, without attributing them to a particular hand. Native runs require v2 before input, retain results across delivery retries, and wait for native sink acceptance before guided progression. Browser-only runs retain the new task's results and feedback locally. No new Forms endpoint, old Forms mapping, or native schema is reused or changed.
- Saved complete runs reopen feedback without replaying any prompt. An interrupted, incomplete guided task does not silently restart within the same run ID; start a fresh run to repeat it. DEV Skip does not fabricate any result.

## Verification

Run the Node suites and `scripts/verify-environments.py`. The offline Chromium test in `tests/single-hand-browser.cjs` intercepts every request and uses a fake v2 port for the native path. It covers left to right switching, prompt and viewport fit, feedback restoration, and no stale typing or feedback controls on Menu entry. Physical typing, native gaze and warehouse receipt require separate device verification.

```sh
node surface-inputs-dev/tests/single-hand-browser.cjs
```

Use a local Playwright install with Chromium. `ARCADE_PLAYWRIGHT_MODULE` and
`ARCADE_CHROMIUM` may point to an existing installation for local verification.
