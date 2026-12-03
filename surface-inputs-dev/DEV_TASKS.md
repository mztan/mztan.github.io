# Additional guided DEV stages

Hunt-and-peck and Menu are stages four and five of **Start Dogfooding**, after Targeting, Scrolling and twenty-prompt Typing. They are not extra landing choices. The five-stage flow is deployed in both environments; subsequent changes are DEV-first.

## Hunt-and-peck typing

- Use only index or middle fingers; complete ten prompts from the existing natural-language-with-punctuation corpus and press Enter after each.
- Capture, calculations, canonical expected prompt/input stream and final text are unchanged. The task-specific H&P Form receives prompt results plus separate Likert/freeform feedback. New H&P Keyboard intent observations use `activity_id=keyboard_hunt_and_peck` through the existing v2 `task_id`; ordinary Typing remains `keyboard_punctuation`. Paired Arcade UXR and feedback routing still use `keyboard_punctuation`, with `task_profile=keyboard_hunt_and_peck` identifying H&P result details. The intent-only rename uses the same implementation in both environments and needs no APK or schema change.
- Historical observations and retained native payloads are not renamed or backfilled. Explicit retries reuse their original identifiers and payloads.
- Prescribed finger/style metadata does not verify actual finger use. No new typed schema fields or wire versions are added.

## Menu

- Reach Menu after H&P feedback. Complete the 3-level, 5-level and additional 5-level gray paths. Hover opens submenus; a terminal selection completes each target. Wrong selections and empty-space dismissals remain separate measurements.
- Browser and APK retain local results and send full three-target JSON plus separate Likert/freeform feedback to the task-specific Menu Form. APK keeps three Arcade UXR observations and feedback. DEV optionally adds three touchpad `menu` JSON observations on an explicitly capable host; older v2 hosts stay Arcade-only. New rows also include clipped horizontal traversal from the first submenu's left boundary to the last submenu's first entry, excluding root approach and final-item interior, with unavailable values kept as null. See [migration details](MENU_INTENT_MIGRATION.md).
- Only Menu feedback is final **Finish**. Receipt states and retries remain destination-specific; request sent or sink accepted does not establish server storage. See [Menu details](MENU_TASK.md).

## Preserved Files history

The Files page, original model/driver, collector entry, saved results and outboxes remain outside the new flow. New flow version 3 never rehydrates or relabels old version-2 Files data as Menu; old links restart without deleting history. No new landing choices are introduced.

## Collection and validation

Each task has one Form shared across environments. The parent's Menu endpoint/question mappings are included after the owner's respondent-access update. Parent review and a separately controlled stored-response test precede publication. H&P/Files mappings and prior verification are unchanged; [their earlier verification](TASK_FORM_VERIFICATION.md) is not Menu storage proof.

All client tests intercept HTTP and use mock native ports. They verify full client data/flow and original canvas rendering, not physical headset input, APK networking or Scuba/Google backend receipt. Unavailable configuration, storage or v2 capabilities block measurement without silently dropping a stage.
