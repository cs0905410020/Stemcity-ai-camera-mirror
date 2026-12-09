> Phase 5 update: see [current implementation, webcam workflow and measured results](phase5.md). Earlier phase details below remain as historical foundation checks.

# Phase 4 validation and hardware acceptance

## Automated results

Validated on Windows, Node 22.12, Next.js 16.5.1, Python 3.11.8 and MediaPipe 0.10.35. Python 3.12 is recommended but has not been executed on this workstation. Use Node 22.13+ for the full lint toolchain's advertised engine range; lint also executed successfully on the existing 22.12 install.

- **25 frontend tests**: mirrored contain projection, portrait/horizontal letterboxing, anchor mapping, scale/offset/rotation, confidence gates, guidance, interpolation, time-based smoothing/loss/reacquisition, accessible toggles, garment switching/category cycling/reset, color/pattern compositing and cache reuse, camera device constraints/track release/pending-permission cancellation, WebSocket reconnection/backoff/protocol rejection/unmount, composed capture and URL revocation.
- **13 backend tests**: Phase 1–3 regressions, catalogue/category/active filters, missing items, all 40 color/pattern combinations, configuration validation, static asset/CORS/path traversal, primary continuity across model ordering changes, tracking loss/reacquisition, partial body handling, migration preservation of existing clothing rows, plus actual native MediaPipe initialization and blank-frame inference with segmentation off/on. Blank input correctly returns no landmarks or segmentation. WebSocket tests also assert all client slots are released after cancellation/disconnect.
- TypeScript strict validation, ESLint and optimized Next.js production build pass.
- Alembic upgrade to revision 0002, idempotent sample garment seed and `pip check` pass.
- Frontend texture/render/capture tests use controlled Canvas/Image test doubles; they verify composition and lifecycle contracts, not human-body visual fidelity.

The Windows sandbox blocks the loopback socketpair needed by asyncio/TestClient; backend tests run successfully with local socket access. Starlette emits a non-failing deprecation warning for its httpx test adapter.

## Browser checks

The running mirror on port 4091 was checked with its actual database and backend: four garment thumbnails loaded, item selection worked, Blue and Checks controls updated, asset preparation produced no error, hide/show controls and settings worked, diagnostics were hidden initially, and the no-camera error was actionable. Layout was inspected at desktop, 1080 × 1920 portrait and 390 × 844 mobile dimensions; the portrait toolbar bottom was measured at 1908px inside a 1920px viewport, and mobile had no horizontal overflow. The embedded test browser showed the fullscreen fallback notice, so native browser fullscreen remains on the physical checklist. These checks do not replace physical display validation.

**No usable physical webcam is exposed to the test browser.** Human face/body detection, live garment alignment/occlusion, actual screenshot appearance, multi-camera hardware switching, sustained FPS, CPU/memory/latency soak behavior and physical kiosk touch behavior remain unverified. No fake runtime tracking or substituted webcam images were used to claim these checks. Synthetic points occur only in clearly scoped unit tests.

## Manual acceptance checklist

1. Attach a webcam. Open Chrome/Edge at `http://localhost:4091`. Run only one frontend and one backend. Deny camera permission once and check the message; allow it in site settings and retry. Verify no microphone permission is requested.
2. Confirm real movement and horizontal mirroring. Enable **Settings → Developer diagnostics** to show landmarks, FPS, inference/round-trip times, visibility, connection, detected candidate count and primary ID. Normal mirror mode must hide these.
3. Test 720p and 1080p webcams, 4:3/16:9 and portrait-capable devices, browser resize, 1080 × 1920 fullscreen and landscape. Confirm video aspect ratio stays correct and landmarks/garments share the same letterboxed rectangle. Automatic video rotation is not implemented.
4. Select each garment category and all supported colors/patterns. Move slowly sideways and rotate/tilt shoulders. Check that clothing follows shoulders/hips without crossing the mirrored left/right anchors. All samples are approximate 2D illustrations.
5. Use width/height and horizontal/vertical sliders. Confirm positive horizontal moves right in the mirror; reset and remove. Change categories and use Previous/Next. Check the correct garment appears and no stale texture remains.
6. Move close so hips disappear, hide a shoulder, turn sideways, occlude the torso and leave the frame. Clothing must hide immediately for invalid anchors and clear within 700 ms without results. Return and verify smoothing restarts without blending from a stale location.
7. Add a second person and swap which person is nearer the image center. Change detector ordering by moving. Check primary continuity and bystander guidance. When the primary leaves, the overlay should not instantly jump to a distant person. After a one-second loss reacquisition is allowed. Crossing people remain a documented limitation.
8. Enable **Experimental forearm occlusion**, cross arms over the torso and move hands slowly. Confirm only supported visible limb regions are restored. Try fast movement and poor light; turn it off if sleeves/background are restored incorrectly. This is not an exact arm/finger segmenter.
9. Capture a visible outfit. Check PNG preview matches the live mirrored camera and chosen garment with no UI/diagnostics; Retake, Save locally and Delete. Deny a capture with invalid torso tracking and confirm the explanatory message. Check no images appear in the backend filesystem or database. Deleting a preview does not delete an explicitly downloaded OS file.
10. With two actual cameras attached, use the settings selector and Refresh camera list. Confirm the old device indicator turns off, the new device opens, and tracking reconnects with fresh state. Unplug the active device and retry. Camera labels may require permission.
11. Stop/restart FastAPI. The video should continue while overlays disappear and tracking reconnects. Disconnect/reconnect network only if using a consented nonlocal backend. Stop camera and leave the page; check all camera indicators turn off and no old WebSocket remains.
12. Run a 10-minute session at 5/10/15/30 requested FPS, once with diagnostics off and once with segmentation enabled. Record actual FPS, inference/round-trip p50/p95, CPU and memory in Task Manager. Watch for increasing memory or delayed overlays. No hardware performance guarantee is made by the automated checks.

Complete this checklist and profile the mirror computer before proceeding to Phase 5 grooming/eyewear.


## Phase 6

See [Phase 6 executed checks and remaining manual hardware acceptance](phase6.md). Historical software results: 92 frontend tests, 39 backend tests, strict TypeScript, lint, production build, migrations and dependency check passed. Real WebSocket blank-frame inference returned ready face/pose models and no detections. The live browser exercised real catalogue selection and applied an Interview recommendation. That browser reported No camera found; microphone permission/device request timed out. Raw CPU benchmark: [phase6-benchmark.json](phase6-benchmark.json), explicitly blank-frame measurements, not live webcam FPS. Later Chrome webcam validation is recorded under Phase 7.

## Phase 7

[Full Phase 7 evidence and manual acceptance checklist](phase7.md). 129 frontend / 50 backend tests, strict TypeScript, ESLint, production build, migration drift and dependency checks passed. Native WebSocket blank-frame inference with face/pose/optional hands returned ready models and unavailable gaze/posture. Calibration gates, automatic completion, pause/resume/end and insufficient-data reporting were exercised in the running UI.

Controlled physical Chrome webcam validation succeeded: 120 valid calibration samples, then a 30-second practice report with 226 visual observations, 30.0 seconds union visual coverage, 71% gaze coverage and 96.2% estimated camera-facing share of valid gaze time. Scoring stayed off. Live eyewear and uncertain/lost tracking states were observed. No ground-truth gaze/pose accuracy is claimed. A bystander warning appeared during parts of testing, so robust multi-person behavior needs further physical acceptance.

Physical microphone/speech accuracy, recording/playback, full-body combined-overlay alignment, deliberate gaze trials, OS export completion, 36-inch display interaction and ten-minute performance remain unverified. The in-app-browser download wait timed out; generation/escaping tests passed. Optional Whisper/LLM/Python TTS inference was not run. Blank-image CPU benchmark medians were 31.7 ms without hands and 42.3 ms with hands; see raw Phase 7 benchmark files. These are not live camera FPS. This is the historical Phase 7 result. Current Phase 8 evidence is below.

## Phase 8

See [the full implementation/validation report](phase8.md) and [actual hardware/preprocessing measurements](phase8-benchmark.json). 147 frontend tests, 69 backend tests, TypeScript, lint, production build, migration/drift and dependency checks passed. Native blank-frame WebSocket inference returned ready face/pose/hand models without invented detections.

The browser correctly displayed mode selection, measured hardware and disabled generation for unconfigured providers. A source encoding regression was repaired and rebuilt. Browser upload automation timed out; it is not counted as a UI upload pass. API image/preprocessing/private access tests passed.

No real diffusion model result, AI output quality assessment, GPU inference benchmark, new physical webcam alignment test or camera-FPS-during-generation result is claimed. The proposed server is not deployed; generation remains disabled per the user. AI grooming, semantic body-part parsing, 3D eyewear and temporal photorealistic video are not implemented. Phase 8 remains partial and Phase 9 is not ready.
