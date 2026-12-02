# DEV Menu intent migration and horizontal traversal

## Optional native destination

Menu continues sending the existing opaque Arcade results. A new native host may additionally advertise `menu` in `touchpad_metric_families` and `menu_details_utf8_bytes: 2048` in `limits`. The required five typed families and existing required limits remain unchanged. The canonical manifest lists Menu under `optional_touchpad_metric_families` / `optional_limits`, not the required typed metric map.

`SurfaceInputsTransport.supportsMenuIntent()` requires negotiated v2, the advertised family and a compatible optional limit. New Menu runs freeze this decision before measurement. Old hosts receive Arcade only; saved runs without a route flag remain Arcade-only, even after a host upgrade. No historical backfill or capability-driven rerouting is performed.

Menu intent wire format is v2 `type: touchpad`, `metric_family: menu`, `task_id: stp_cascading_menu`, `elapsed_ms` from the original target row, and a stable `_intent_target_<index>` ID. `details` is the exact serialized `{details_version:1,target:<enriched row>}` string paired with its Arcade result. No cross-family typed metric fields are sent. Validation requires a bounded complete JSON object, positive integer version, strict depth/duplicate-key rules, finite numbers and normalized recursive identity/window/stream-key exclusions. Existing Arcade and typed-family validation is unchanged.

## Horizontal measurement domain

The independent accumulator leaves `MenuTrials`, original counters, target paths and canvas paint unchanged. In CSS pixels, column width is `W/5`; measurement begins at the left edge of the first submenu (`cw`) and ends at the first entry into the last submenu's left edge (`(depth-1)*cw`). The theoretical minimum is `(depth-2)*cw`, for original path depths 3 and 5.

Only continuous eligible mouse samples with actually revealed submenus establish coverage. Boundary positions are interpolated between samples, including their Y coordinate: the first/final crossing must enter the corresponding visible submenu **panel**, not a guessed target center. Absolute horizontal travel is clipped to this strip and includes observed backtracking. Root-menu approach, vertical travel and movement inside the final submenu/item are excluded. The first complete boundary-to-boundary pass freezes the horizontal result.

Metrics added to each original row:

- `stp_menu_horizontal_actual_distance_px`: measured clipped horizontal travel, or null.
- `stp_menu_horizontal_minimum_distance_px`: theoretical geometry-derived minimum.
- `stp_menu_horizontal_path_efficiency`: minimum / actual (0..1), or null.
- `stp_menu_horizontal_trace_valid`: complete valid coverage boolean.
- `stp_menu_horizontal_unavailable_reason`: null when valid, otherwise a concrete missing/invalid-coverage reason.

Direct touch/pen, stale/nonfinite samples, pointer cancellation/leaving, focus/visibility loss and geometry changes invalidate unfinished coverage. Wrong selection/dismiss/reopen after coverage starts does not reset to a better retry; accumulated travel stays in the accumulator but actual/efficiency are unavailable. Before the first boundary, wrong selection/dismiss clears continuity without selecting a best pass. An already-inside first sample or outside-panel boundary crossing cannot be replaced by a later favorable pass. After final entry, in-item movements/clicks cannot change the frozen metric; selection success remains the original separate measure.

## Retention and retries

New Menu native delivery comprises two Arcade rows, two Menu touchpad rows when supported, and the existing Arcade feedback. All required ACKs must be accepted before Finish; the two Form submissions remain an independent destination. Queue preflight reserves four or two target observations according to the frozen route.

Run stores pin task, original/enriched target rows, route and every serialized payload/ID. Only the feedback payload can be added once. Missing or changed new-route snapshots fail closed instead of reconstructing an observation. Pre-snapshot historical rows preserve their prior Arcade reconstruction contract. Reload never treats a destroyed SDK queue as receipt; an explicit retry uses retained payloads, skips accepted channels and never resends Forms.

## Client evidence

Tests use intercepted HTTP and fake private ports only. The original model/paint/geometry, other task measurements, required manifest and existing nine legacy / thirty-seven v2 fixture bytes remain protected. A separate `tests/fixtures/native-menu-messages-v2.json` contains two actual SDK Menu/Arcade pairs for native interoperability. These are client/fixture checks, not physical tracking, native backend or Google response proof. This change is DEV-only; parent owns native receiver changes and publication.
