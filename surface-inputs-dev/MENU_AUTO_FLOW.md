# Automatic DEV Menu progression

The December3 Menu UI opens the first root menu when the opening-page **Start** succeeds. There is no separate Open menu/Next path control, brand wordmark or Selections/Wrong counter; only the current **Path 1 of 2** / **Path 2 of 2** label remains in the normal task footer.

After a correct terminal selection, a compact **Complete** toast appears for 600 ms. Pointer input is blocked during the transition. The next root opens automatically with a fresh geometry-dependent horizontal tracker and fresh target start time; the toast and any blocked-readiness wait are excluded from that second target's elapsed time. The final toast leads to the existing feedback dialog. Wrong selections and dismissals immediately reopen the same root, preserving that target's original start time, counts and horizontal coverage invalidation rather than selecting a best retry.

A failed next-path readiness/storage check leaves measurement stopped and displays **Retry next path** only in that error state. The button or a subsequent native ACK/capability event rechecks readiness; the first completed row is kept and the second timer starts only after recovery. Hidden documents defer the next root until visible. Task abort, page hide and restored feedback cancel pending toast/animation/visibility/retry actions, so they cannot reopen or emit a late result.

The original MenuTrials algorithms, 3-level/5-level targets, item paint/geometry, 8 px tap slop, horizontal metric definitions and capability-gated Arcade/touchpad delivery are unchanged. The root opening/progression timing boundary is explicitly changed by this UI request. Existing immutable result/Form/native receipts, historical rows and destination-specific retries remain unchanged. Menu-specific blank header/footer layout slots preserve the previous canvas size rather than rescaling the measurement area.

## Horizontal efficiency repair

Two valid mouse traces previously produced unavailable horizontal efficiency. Crossing the last column before the final submenu was revealed is not an entry into that submenu: the accumulator now keeps observed clipped travel and backtracking, then finishes at the first actual visible-panel left-edge entry. A gray-root mouse click without a preceding hover sample can also provide a real cursor release point; that unmeasured root point now anchors the subsequent first-submenu crossing. Neither change resets a started trace, drops backtracking, estimates missing movement or substitutes zero/one for unavailable data.

Unsupported or held-button input in the excluded root approach clears only its unused continuity anchor; a later fully observed mouse crossing can still start measurement. The same interruption after the first boundary remains invalid. Missing first/last coverage, stale time, resize and contact-only input without an observed cursor trace remain unavailable. Previously retained rows are not recalculated or backfilled; these fixes apply to new measurements. The original MenuTrials model, JSON field/schema definitions, Forms/native destinations and exact retry snapshots are unchanged.

All validation uses intercepted HTTP and mock native ports. These checks are not physical Surface Inputs or backend-storage evidence. This change is DEV-only; production and publication are parent-owned and unchanged until separately authorized.
