# Typing input and guided navigation

## Input assistance

The main typing edit box always uses autocorrect off, autocomplete off, autocapitalization off and spellcheck false. System and Custom correction choices are disabled. Dataset changes, resets and URL parameters cannot re-enable automatic correction. Ordinary Typing and Hunt-and-peck share this policy.

The change is limited to input configuration. Capture, calculations, task IDs, prompt corpora, collectors and retained submissions are unchanged. It does not modify the TrackingService model or claim physical decoder behavior.

## Guided Home controls

Guided dogfooding pages do not mount the web Home control or its style node. An existing static Menu navigation anchor is removed during initialization. Standalone task navigation and failure-recovery links remain available. The native Android Main Menu control is separate and unchanged.

## Validation boundary

Regression tests cover exact configuration-only source changes, disabled assistance and guided navigation removal. Browser tests intercept every HTTP request and use mock native ports. Native gaze behavior and physical IME behavior are not verified by these client tests. This change is DEV-first; production promotion requires separate approval.
