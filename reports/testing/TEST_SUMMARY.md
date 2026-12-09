# STEMCity QA summary — 9 December 2026

**NOT PRODUCTION READY** for the complete Phase 1–9/shared-kiosk specification.

Executed final suites: **76 backend**, **181 frontend**, **3 production browser**, **3 development browser**, and **20 API probe** cases. Fresh-environment backend regression also passed 76 tests. These are software checks; browser media uses a simulated camera.

Machine-readable evidence: [test-results.json](test-results.json). Status counts including aggregate checks and unavailable acceptance: `{'Passed': 296, 'Blocked': 8, 'Not implemented': 3, 'Not executed': 7}`. The broader [requirement matrix](test-matrix.json) conservatively leaves unverified acceptance criteria Not executed; these are not inferred passes from related unit tests.

Twelve pre-existing correctness/resource/security regressions were reproduced on immutable commit `f1a084d54f108069e10e5df8396d7e3312e6f2be` and fixed. See [bugs](BUG_REPORT.md), [files changed](FILES_CHANGED.md), [coverage](COVERAGE_REPORT.md), [performance](PERFORMANCE_REPORT.md), [hardware](HARDWARE_VALIDATION.md) and [release gates](PRODUCTION_READINESS.md).

Clean npm and Python installations succeeded in ignored isolated QA directories. Final npm, installed Python and clean Python dependency audits found zero known advisory entries. The starting Python environment had 23 advisory entries, including duplicates, in pip/setuptools/pytest; upgraded versions were retested. Node 22.12 produces an engine warning for eslint-visitor-keys (requires ^20.19, ^22.13 or >=24); ESLint 9 emits an upstream deprecation warning. Tests pass, but a supported Node/toolchain must be pinned before release.

User database and private media were not used by destructive tests. SQLite migrations and seeders ran on disposable databases. No camera/audio images or transcripts were uploaded to AI providers. The source inventory covers one app page, 74 HTTP operations, one WebSocket, 17 application tables (18 including Alembic), and installed model filenames. Phases 1–7 have implemented software; Phase 8 remains partial and Phase 9 is absent.

Limitations: no new physical webcam/microphone acceptance, no real photorealistic generation, no complete 85% critical-logic coverage gate, no 2/8/24-hour physical kiosk run, and no shared-user isolation certification. No claim of exhaustive correctness is made.
