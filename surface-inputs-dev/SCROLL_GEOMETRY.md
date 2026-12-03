# Fixed Scroll measurement geometry

The primary Arcade Scroll task uses a fixed **700×588 CSS-pixel** frame and scroll pane. This preserves the reference700px width and520px inner height, with32px padding and2px borders. Text is32px with48px line height. The destination band is700px wide and150.4px high, centered294px from the frame's top.

Window size affects placement only. Smaller windows expose overflow instead of shrinking the task, rewrapping its text or changing the target band. The band is positioned against the fixed frame, not the browser viewport, and stays still while the text scrolls.

The reference study styles, target-selection RNG, success test, timing, audio, typed metrics and submission paths are unchanged. This is DEV-first; historical results are not rewritten and production promotion remains separate.

Validation covers six viewport sizes, matching frame/text/band geometry and text scroll height, active resize with unchanged prescribed target and alignment distance, six actual wheel-completed targets and feedback-to-next-round control cleanup. Browser HTTP is intercepted. Physical headset rendering, native gaze behavior and server receipts are not established by these client checks.
