# Feature validation

| Feature | Executed evidence | Limits |
|---|---|---|
| Foundation/startup | Clean installs, dev/prod startup, health/config, migration/seed idempotency, TS/lint/build | Windows/Python 3.11 only; no Linux/Python 3.12 certification |
| Camera/mirror | Simulated Chromium permission denial/grant, CSS mirroring, start/stop/restart, one video element; hook device switching/late permissions | Physical sensor, unplug/replug and target display blocked |
| Face/body/hands | Real MediaPipe blank-frame CPU inference, WS, replay rejection, malformed envelopes, geometry/smoothing/stale state/backpressure | No new human alignment, gaze ground truth or motion/occlusion accuracy |
| Clothing/grooming/eyewear/accessories | Catalogue variants, slots/layers, 77 media paths, rendering/anchor tests, restoration | Canvas engine tests use synthetic landmarks/mocks; not a visual quality certificate |
| Capture/comparison | Browser captures four simulated-frame looks; grid, same-frame slider, export preview, single stream live freeze/resume; rename/apply/consent/persist/delete | No new physical combined-appearance acceptance or actual downloaded-file inspection |
| Assistant | English/Hindi/Hinglish parser/context tests; browser text actions; executor validation/cancellation; STT permission/fallback and TTS cleanup doubles | Physical audio, Whisper, TTS/Ollama/external response quality blocked; no local wake detector |
| Presentation/interview/prompter | Aggregate validity/coverage, calibration geometry, sessions/reports/history/goals/interview/transcript/privacy/export escaping tests | No certified psychological assessment; physical gaze/speech accuracy unvalidated |
| AI still preview | Upload decode/limits/GrabCut, private session tokens/expiration, provider guards, queue/cancel/timeout/OOM/release doubles | No real generative model run; unavailable model is not replaced with fake output |
| Kiosk/Phase 9 | Bounded backend soak and cleanup tests | Shared-patron reset/auth absent; Phase 9 absent |

[inventory.json](raw/inventory.json) lists every frontend source module/export, backend source module/top-level symbol, HTTP operation, application table and installed task model. There are 105 frontend modules and 50 backend modules in that source inventory. No code was removed solely because static search found no direct caller; model registration and framework/dynamic references were preserved.

[test-matrix.json](test-matrix.json) preserves the request's checklist. A Passed result applies only to the cited scope. No approved visual baseline or complete screen-reader audit was available. [Portrait](raw/portrait-standby.png) and [landscape](raw/landscape-standby.png) screenshots are current standby views, not regression baselines.
