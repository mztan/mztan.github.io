# Surface Inputs web tests

The keyboard and touchpad tests are versioned in this Git repository and published through GitHub Pages.

## Environments

- **Production:** [surface-inputs/](https://mztan.github.io/surface-inputs/)
- **Development:** [surface-inputs-dev/](https://mztan.github.io/surface-inputs-dev/)
- **jvision preview:** [jvision/](https://mztan.github.io/jvision/) — a copy of dev with the Menus, Circles, Files, Storefront, Photo crop and Map landmark tasks added; see its README.

Dev is a plain sibling copy for fast iteration, not a separate backend. Its small bottom-right **DEV** pill is rendered from the exact `surface-inputs-dev` URL path, not hardcoded in HTML. **Uploads are enabled in both environments.**

The owner authorized the five-task production promotion on November30: Targeting → Scrolling → Typing → Hunt-and-peck → Menu → Finish. Both environments use the same task instructions, measurements and per-task Forms. Skip remains DEV-only. Browser and APK flows send results/feedback to Forms; APK also emits native telemetry. New custom-task stores are environment-local, while legacy records are preserved without migration or backfill. An opaque Form request-sent receipt is not proof of server storage. See [DEPLOYMENT.md](DEPLOYMENT.md) for validation boundaries.

Read [DEPLOYMENT.md](DEPLOYMENT.md) for dev refresh, verification, publication and explicit production promotion. Agents must also read [AGENTS.md](AGENTS.md).

The task suites retain upstream source attribution in each environment's README and `UPSTREAM.json`. Browser identity/Google Forms and native WebView message transport are documented in each environment's `TELEMETRY.md`.
