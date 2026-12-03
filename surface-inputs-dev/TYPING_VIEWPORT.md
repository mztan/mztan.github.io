# Typing viewport fit

The main Typing and Hunt-and-peck page opts into `typing-viewport.css`. The outer HTML/body viewport is fixed to the current window and cannot scroll. Border-box sizing keeps padding inside the available width and height; it no longer expands the card beyond the panel.

The base scale is18px, with20px prompt/input text and20px card padding. Guided dogfooding omits the unused settings rail and its opening-page Home link; standalone Home and the native Android Main Menu control remain. The prompt, edit box, error state and feedback remain within the app panel. Textarea, standalone settings and modal panels retain their own scrolling when needed; the outer document does not scroll.

The stylesheet applies only to the marked typing page. Scroll's fixed700×588px frame and its inner scrolling are unchanged. Input capture, automatic-correction OFF policy, calculations, corpora, telemetry, Forms and the native APK are unchanged. DEV-first; production promotion is separate.

Client validation compares before/after bounds and checks Typing/Hunt-and-peck at832×542,700×420and390×844, including wheel attempts, text entry, error display and feedback. Isolated layout fixtures are not completed-task, physical IME or native gaze evidence. Full flow validation uses intercepted HTTP and mock native ports.
