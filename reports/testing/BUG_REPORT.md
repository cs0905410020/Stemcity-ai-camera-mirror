# Fixed regressions

The new tests were executed against original source without modifying the working checkout. [Backend preimage XML](raw/backend-preimage.xml) records four expected failures; [frontend preimage JSON](raw/frontend-preimage.json) records eight expected failures (18 unaffected tests pass). Final suites pass after fixes. Baseline-red executions are evidence, not hidden final failures.

| ID | Severity | Root cause and trigger | Fix / regression |
|---|---|---|---|
| QA-001 | Medium security | Arbitrary Host could read local private report routes; synthetic in-memory report exposed | TrustedHostMiddleware on HTTP/WS; test_host_boundary; runtime API probe |
| QA-002 | Medium | Saved base layer skipped catalogue/category/outer-layer validation | Validate both layers; test_saved_base_layer_availability_and_category |
| QA-003 | High | Provider release exception skipped input cleanup and killed the worker | Record safe failed state, clean inputs, keep worker running; release-failure test |
| QA-004 | High | Report session marked complete before a failing database commit | Roll back and publish completion only after commit; database-failure retry test |
| QA-005 | Medium | Polling error cleared busy flag, enabling duplicate AI jobs and hiding cancel | Guard active job state independently; cancellation remains available; AI hook tests |
| QA-006 | Medium privacy | Overlapping recording starts and microphone permission resolving after stop | Pending-start guard, late owned microphone cleanup and video setup cleanup; recording hook test |
| QA-007 | Medium | Rejected asynchronous frame buffer conversion caused an unhandled rejection | Report recoverable error and reset encoding state; tracking hook regression |
| QA-008 | Medium | Camera frame disappearing during canvas copy threw outside error handling | Catch copy failure; tracking hook regression |
| QA-009 | Medium | Slider export stretched mismatched portrait/landscape images | Use contain framing for both images; portrait export test |
| QA-010 | Medium | Null persisted overlay entry threw while loading gallery | Reject malformed record; real loader with controlled IndexedDB fixture |
| QA-011 | Medium privacy | Browser recognition start exception retained microphone ownership | Cancel/release on failed start; speech provider regression |
| QA-012 | Medium resource | Rejected local TTS playback retained media URL and prevented clean retry | Revoke/pause on failure, fresh request controller; TTS retry regression |

Dependency remediation: pytest >=9.0.3, pip >=26.2 and setuptools >=84.1 in QA setup; actual audited environment uses newer compatible versions. No production user data migrated or deleted.

Open release issues are in PRODUCTION_READINESS.md. No remaining reproducible failure in the final exercised suites was concealed. Initial browser harness failures (fixture placement, media grant setup, incorrect CSS selector) were corrected and retested; they were not classified as physical product failures.
