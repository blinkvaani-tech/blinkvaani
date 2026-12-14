# Development checklist and changelog

## Starting checkpoint

Before editing, the source, SQLite migrations, API, frontend routes, communication engine, training, field trials and project guides were inspected. Nine backend checks and the Edge workflow passed on the previous build. A verified local code checkpoint was created under runtime/checkpoints/20261208-175652. No participant database was present in the default runtime directory at inspection. The supplied model stays in its original location.

| Area | State at inspection | Development checklist |
|---|---|---|
| Communication | Working guest studio, local frames, Morse letters/digits, gaps, scanning and speech | Extend punctuation, editing, camera diagnostics, speech options, calibration profiles |
| Roles | Working private history, email verification, recovery, caregiver invitations and acknowledgment | Add remembered sessions, message filters/exports, permission detail and activity |
| Administration | Working account suspension, model metrics, audit export and settings | Add health, usage measurements, backups, restore and feedback resolution |
| Research | Baseline, SVM and Random Forest, versioned models, numeric CSV and two trial types | Expand comparisons, independent evaluation, recorded conditions, notebooks and reports |
| Accessibility | Responsive studio, large text and high contrast | Add theme, motion controls, richer navigation and localized labels |
| Delivery | Previous report, deck, launch/setup scripts and project ZIP | Update academic authorship and deliverables, licensing, extraction and installation verification |

## Release changelog

| Phase | Changes delivered |
|---|---|
| 1. Audit and preservation | Captured a source checkpoint and verified the previous test suite. Kept the supplied landmark weights in place. |
| 2. Detection and decoding | Added bilateral measurements, tracking-quality gates, a live EAR chart, timing diagnostics, supported punctuation and reversible editing. |
| 3. Calibration and hands-free input | Added guided sampling, named profiles, adjustable pauses and keyboard row and column scanning. |
| 4. Language and speech | Extended personal word and sentence suggestions, editable categorized phrases, localized controls and installed-voice settings. |
| 5. Identity and data | Added optional remembered sessions, authenticator verification, Google account linking, ordered migrations and optional PostgreSQL storage. |
| 6. Role-based workspaces | Added measured dashboard activity, per-connection delivery controls, assistance acknowledgment timestamps, service health, backup and feedback management. |
| 7. Research | Added independent participant evaluation, model comparison, five trial types, consent metadata, saved trial controls and eight study notebooks. |
| 8. Reporting and accessibility | Added selected CSV/Excel/print exports, history retention, dark mode, reduced motion and automated checks on representative pages. |
| 9. Windows verification | Exercised migration, restore, fresh setup, production build, browser replay and optional PostgreSQL. Browser tests start private services on OS-assigned ports. |
| 10. Submission | Updated the academic report, presentation, walkthrough, diagrams and viva. Added a source allowlist and a checked release inventory. |

See the [final development report](FINAL-REPORT.md) for counts, measured outcomes, operating instructions and remaining verification.

