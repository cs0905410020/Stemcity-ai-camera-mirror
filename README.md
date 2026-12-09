# AURA — AI Smart Mirror

A Next.js/TypeScript camera mirror with a local FastAPI + CPU MediaPipe tracking backend. **Phases 1–7** include a database-backed 2D wardrobe, grooming/accessories, local snapshots and comparison, multilingual commands, optional speech/LLM adapters and a presentation practice coach. The mirror uses explicit camera start/stop, real face/pose inference over WebSocket, letterboxed landmark projection, model/connection status, fullscreen and portrait layout. Phase 7 software validation and a controlled live-camera session passed; microphone, accuracy and target-hardware acceptance remain open. Phase 8 is partially implemented; see its current status below.

## Phase 8 — partial implementation

**Live remains the default. Photorealistic generation is disabled until a compatible provider is deployed and validated.** The supplied `stemcity.ai` domain is the public website, not a deployed inference worker; no images were sent to it. Phase 9 has not started.

The wardrobe offers **Live / Enhanced / AI Realistic**. Enhanced adds body-aware mesh deformation, optional garment-only brightness adaptation and selectable existing person-mask/forearm occlusion. A shirt/T-shirt base can be retained under a blazer/jacket and captured/restored. XS–XXL/style-fit presets change illustration scale only; physical sizing requires real measurements and a manufacturer chart.

Added hardware/license reports, validated temporary garment uploads, crop/rotation/GrabCut foreground processing, private bounded jobs, cancellation/timeouts/expiry, image consent, AI comparison/gallery plumbing and multilingual commands. Examples: **Show realistic preview**, **Cancel generation**, **Return to live mirror**, **realistic preview dikhao**, **जनरेशन रद्द करो**. Uploaded garments feed available AI still providers; they are not automatically added to the live catalogue.

Upgrade from `backend` with `.\.venv\Scripts\python.exe -m alembic upgrade head`. Migration **0006** adds manufacturer size charts without fabricated measurements. Existing run commands below remain valid, with Next.js on **4091**. No advanced package is needed for Live/Enhanced.

Optional dependencies are isolated in `requirements-ai-fashn.txt`; **do not install them into the web backend venv**. The FASHN 1.5 adapter uses a separate cancellable process and offline-provisioned weights. Top-level code/weights are Apache-2.0, but its bundled parser inherits SegFormer's non-commercial restriction; commercial use of that complete local/self-hosted pipeline is blocked. Remote-worker and FASHN API adapters need configuration and explicit image consent. No remote/paid inference was performed.

Actual hardware: i9-10980XE, 18 cores / 36 threads, 31.8 GB RAM, Quadro P600 with **2 GB VRAM**. Separate AI runtime/weights are absent; available memory was below the local application guard. Preprocessing plus pixel quality checks measured **72.98 ms median / 82.48 ms p95**, not AI inference or live FPS.

Checks: **147 frontend / 69 backend tests**, TypeScript, lint, production build, migrations, dependencies and native tracking WebSocket smoke passed. Browser mode/hardware/unavailable-provider UI worked; browser upload automation timed out, while API upload/preprocessing tests passed. No real photorealistic output, GPU inference benchmark or new webcam alignment validation is claimed. Semantic body-part parsing, AI grooming, 3D eyewear, calibrated measurement and temporal photorealistic video remain unavailable.

See [Phase 8 CPU/GPU/remote setup, licenses, privacy, API/file inventory, benchmarks and remaining acceptance](docs/phase8.md). Phase 8 is **not fully accepted**; Phase 9 is not ready.

## Prerequisites

- Node.js 22 LTS (22.13 or newer recommended for all lint dependencies; runtime/build also validated on 22.12) and npm.
- Python **3.12** recommended, with a MediaPipe wheel for your OS/architecture. The current workstation has Python 3.11, which can also run this code; do not use its registered Python 2.7 launcher default.
- A webcam, a browser supporting `getUserMedia`, and network access for the initial dependency/model downloads. No GPU, database server or cloud API key is required.

Run commands from this repository root unless a command changes directories. On Windows use `npm.cmd` if PowerShell blocks `npm.ps1`.

## Backend — first setup (PowerShell)

```powershell
cd backend
# Use the actual Python 3.12 executable if your launcher is not registered correctly.
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe scripts/download_models.py
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe scripts/create_sample_clothing.py
.\.venv\Scripts\python.exe scripts/seed_face_assets.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1
```

If only Python 3.11 is installed, use `python -m venv .venv` after checking `python --version`. For macOS/Linux use `python3.12 -m venv .venv` and `.venv/bin/python` instead of the Windows executable. Always use the venv Python for pip and Uvicorn to avoid interpreter mismatch.

`requirements.lock.txt`, when present, records exact packages validated on this workstation. The bounded `requirements.txt` supports fresh compatible resolution on Python 3.12+. Revalidate dependency resolution on a different platform or Python version.

Model download is an explicit one-time request to Google's official versioned storage bucket. It prints SHA-256 hashes, never uploads frames, and does not run during application startup. To supply models offline, place `face_landmarker.task` and `pose_landmarker_lite.task` in `backend/models/`. Keep the backend working directory at `backend` so relative configuration paths resolve correctly.

## Frontend — separate terminal

```powershell
cd frontend
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```

Open [the mirror](http://localhost:4091), select **Start my mirror**, and allow camera access. FastAPI runs at [localhost:8000](http://localhost:8000), with [interactive API documentation](http://localhost:8000/docs). Video stays in the browser; small frames are sent to the configured local backend. Microphone access is requested only by explicit assistant push-to-talk or the local microphone test. The preview still works if tracking is unavailable.

## Daily development

In one terminal, from `backend`:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1
```

In another, from `frontend`: `npm.cmd run dev`.

## Checks

```powershell
# from frontend
npm.cmd run typecheck
npm.cmd test
npm.cmd run lint
npm.cmd run build
# from backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
# Optional: with FastAPI running and models installed
.\.venv\Scripts\python.exe scripts/smoke_tracking.py
```

Backend tests cover health, settings persistence/validation, CORS, WebSocket origin/envelope validation, JPEG bounds, real missing-model behavior and native MediaPipe inference on a blank frame (skipped if models are not installed). Blank-frame inference verifies initialization and honest no-detection behavior; a human webcam check is still required for live tracking quality. Frontend tests also cover garment transforms/rotation/scaling, smoothing and loss recovery, clothing state, camera switching and track release, WebSocket reconnection, color/pattern compositing and screenshot URL lifecycle. See [validation](docs/validation.md) for exact results and unverified hardware checks.

## 36-inch portrait / production build

Set the display to **1080 × 1920**, use the browser at 100% scale, and select the expand button or F11. The camera uses contain sizing so a landscape webcam remains geometrically correct on a portrait display, with letterboxing. A physically rotated camera or portrait-capable capture device can fill more of the display; automatic camera rotation is not implemented.

```powershell
# frontend
npm.cmd run build
npm.cmd start
# backend, without reload
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --ws-max-size 450000 --ws-max-queue 1
```

Configure browser/OS kiosk launch only after permissions have been granted interactively. Camera permission is controlled by the browser and cannot be bypassed. Public deployment needs additional hardening described in [architecture](docs/architecture.md).

## Troubleshooting

- **Permission denied:** allow camera in browser site settings, then retry. Use localhost or HTTPS. Close another app if it holds the webcam. Camera stop releases device tracks.
- **Backend disconnected:** check port 8000, the backend console and `NEXT_PUBLIC_WS_URL`. An HTTPS frontend requires a WSS backend. Origin must be in `MIRROR_ALLOWED_ORIGINS`; restart after changing environment files.
- **Models unavailable:** run the download script, check model paths and native dependencies, then stop/start the camera to create a fresh model session. An installed file alone does not prove inference works.
- **Settings cannot save:** run `alembic upgrade head` from `backend`. A migration is required before accessing the settings database.
- **Low tracking FPS:** lower the target in settings, improve lighting, move more slowly, and use one mirror tab. 15–30 FPS is a hardware-dependent goal, not a guarantee. Developer diagnostics show separate inference and round-trip latency values.
- **Overlay lag:** backend landmarks describe the captured frame, while video keeps advancing. Tracking clears when results are stale. Visibility is an estimate; landmarks can fail with occlusion or poor light.

## Structure and contracts

`frontend/src/{app,components,hooks,services,stores,types,utils}` contains the UI, camera lifecycle, transport and overlay projection. `backend/app/{api,core,services,models,schemas,repositories,database}` separates transport, inference and persistence. Alembic migrations live in `backend/migrations`. See [protocol](shared/api-contracts/README.md), [architecture](docs/architecture.md) and [future asset requirements](docs/assets.md).

No raw video, face images or biometric records are persisted by this build. Only user-selected mirror preferences are saved. Captures are temporary in-memory blob URLs until you choose Save locally; Delete, Retake or closing the preview discards the in-app image. Downloaded files must be deleted using your OS. Head angles are not actual eye contact, and the application makes no personality, emotion or attractiveness judgments.
# Stemcity-ai-camera-mirror


## Phase 4 — virtual clothing try-on

Use **Try On** to open the collapsible wardrobe. Choose a Shirt, T-shirt, Blazer or Jacket, then a color and pattern. The four bundled transparent illustrations are original CC0 development assets; they are not photorealistic virtual try-on. Foreground cloth does not measure physical size or fit.

Supported colors: White, Black, Blue, Red, Grey, Green, Navy Blue and Beige. Patterns: Solid, Stripes, Checks, Dotted and Printed. Luminance multiplication preserves the neutral garment's shadows, seams and texture; patterns are clipped to its alpha/mask. Colored logos need dedicated variants in a future renderer.

Fine-tune **width/height** (70–140%) and **horizontal/vertical offset** (±50% of shoulder span / torso height). Reset restores the selected garment defaults; Remove clears it. Previous/Next cycles the selected category. Mirror collapses the wardrobe while retaining the current outfit. Hide controls expands the preview; Show controls or Escape restores it. Fullscreen uses the browser API. Diagnostics and landmark overlays are hidden by default; enable Developer diagnostics in settings to see them. The existing overlay toggles are in the diagnostic panel.

Capture image creates a PNG of the mirrored video plus the currently visible garment/customization and supported occlusion, with no controls or diagnostics. Preview, Retake, Save locally and Delete are available. Nothing is uploaded or automatically written to disk. Capturing a selected garment requires fresh valid shoulders/hips and a loaded asset. No clothing is drawn when a required anchor is unavailable, outside the frame or below visibility threshold.

### Updating an existing checkout

Stop an older backend, then run from `backend`:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe scripts/create_sample_clothing.py
```

Revision 0002 only adds missing clothing fields to the existing table. The asset/seed command is idempotent and does not overwrite existing catalogue rows. Run `npm install` from `frontend` to install the new lint tooling. Frontend dev and production scripts both use **4091**; backend allowed origins match localhost and 127.0.0.1 on that port. Do not launch a second server on an occupied port: stop the existing terminal with Ctrl+C first.

### Garment anchor format and adding items

See [asset requirements and complete insertion example](docs/assets.md). Anchors are normalized source-image coordinates, **unmirrored**: anatomical right is image-left in the supplied frontal assets.

```json
{
  "right_shoulder": {"x": 0.30, "y": 0.20},
  "left_shoulder": {"x": 0.70, "y": 0.20},
  "right_hip": {"x": 0.34, "y": 0.87},
  "left_hip": {"x": 0.66, "y": 0.87}
}
```

The engine derives the neck from the shoulder midpoint, torso height from shoulder/hip midpoints, shoulder span, shoulder rotation and torso tilt. It solves an affine mapping from these asset anchors to observed body anchors. New categories/items do not need renderer branches. Per-item `default_scale`, `width_adjustment`, `height_adjustment` and `position_offset` define optional defaults. API configuration multiplies those defaults with user adjustments.

### Physical webcam validation and limits

The test browser reports **No camera found**; physical webcam compatibility, live human tracking, capture appearance and multi-camera hardware operation are not claimed as validated. Follow the detailed [manual acceptance checklist](docs/validation.md) with your actual webcam before kiosk use.

- At most three candidate faces/poses are requested. A primary torso is selected near the frame center and followed spatially; candidates may reorder without switching the selected torso. If it disappears, no distant candidate is substituted for one second, after which reacquisition is allowed. Crossing/overlapping people can still confuse spatial tracking; this is not biometric identification.
- Time-based landmark smoothing plus animation-frame transform interpolation reduces jitter at the cost of a little lag. The camera never waits for inference. Results older than 1.2 seconds are discarded and garments clear after 700 ms without results. Thresholds prioritize hiding over drawing a misleading garment.
- Frontend transforms and capture use the same native-camera coordinate space and one mirror transform. `contain` preserves aspect ratio with letterboxing on portrait displays. The live camera is not delayed to match inference, so motion can still outrun the overlay.
- Optional **Experimental forearm occlusion** uses primary-person segmentation intersected with highly visible forearm/hand capsules. It is off by default, disabled for results older than 250 ms, and does not provide exact arm, finger, hair or garment-depth segmentation. Enabling it restarts the tracking connection and lazily initializes mask output. It can restore unwanted pixels near sleeves; turn it off if distracting.
- Neutral 2D illustrations cannot warp around the body or reproduce realistic sleeves, drape, depth or fit. Strong sideways turns, low light, loose clothing and partial hips can hide or misalign the preview. No GPU is required. 15–30 FPS remains hardware-dependent, especially with three candidates or segmentation enabled.

Phase 5 grooming/eyewear is now implemented; complete the physical webcam acceptance checklist before hardware sign-off. See the Phase 5 section below.

## Phase 5 — hair, grooming, eyewear and accessories

The existing renderer and single WebSocket now support simultaneous clothing, hairstyle, beard, moustache, eyewear, earrings, necklace, headwear, hairband, tie and bow tie slots. Grooming and Eyewear navigation are functional; Compare and AI Assistant are implemented in Phase 6; Eye Contact remains planned. Each slot supports color, size/position/rotation, visibility, reset and removal. Eyewear adds independent lens color/opacity and a perspective-aware Canvas warp. Selected items appear in a compact removable toolbar with Clear All. Combined PNG capture uses all visible aligned layers and returns a typed, in-memory `LookSnapshot` for Phase 6 comparison. Images are never uploaded automatically.

**Physical validation result:** this test browser exposes zero cameras and camera start returns **No camera found**. No live-person alignment, physical switching, real composite capture appearance or camera FPS is claimed as passed. Open **Settings → Physical webcam validation** in your webcam-capable browser to record manual checks and real metrics. The interactive screen defaults every check to Not run, supports Pass/Fail/Blocked notes, and offers explicit local save/load/clear and JSON export without images or landmarks. Developer diagnostics are disabled by default.

Original CC0 transparent sample assets cover:

- **Hair / Men browsing category:** Short hair, Side part, Quiff, Pompadour, Curly hair, Buzz cut, Medium-length hair, Long hair.
- **Hair / Women browsing category:** Straight hair, Wavy hair, Curly hair, Bob cut, Pixie cut, Shoulder-length hair, Long hair, Ponytail, Bun. All categories are available to everyone; no gender is inferred.
- **Beards:** Light stubble, Heavy stubble, Short beard, Full beard, French beard, Goatee, Corporate beard, Chin strap. **Clean shave / existing hair removal is unavailable.**
- **Moustaches:** Classic, Chevron, Pencil, Handlebar, Thick moustache.
- **Eyewear:** Rectangular, Round, Square, Aviator, Wayfarer, Cat-eye, Rimless, Half-rim, Sports eyewear, Sunglasses.
- **Accessories:** Earrings, Necklaces, Caps, Hats, Hairbands, Ties, Bow ties.

Hair/grooming colors: Black, Dark brown, Light brown, Blonde, Grey, Burgundy, Auburn and a custom color picker. Existing hair remains in the camera feed: these illustrated 2D overlays are not photorealistic replacement. Earrings require reliable pose ear anchors; exact face-mesh ear landmarks are unavailable. Strong turns, partial/occluded faces and fast motion can hide or misalign overlays. Person masks improve only supported background-hair/forearm cases and are experimental.

For an existing checkout, from `backend` run:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe scripts/seed_face_assets.py
```

Migration 0003 extends the existing hairstyle/accessory tables and adds grooming, eyewear and asset variant tables. The seeder creates **47** working local SVG samples and is idempotent. Older backend processes must be restarted to load new routes. Development/production commands remain those above (frontend **4091**, backend **8000**); no paid AI or GPU is required. Optional `MIRROR_MODEL_DELEGATE=GPU` requests a supported MediaPipe delegate with CPU fallback; native GPU execution is not hardware-validated here.

Executed validation: **44 frontend tests, 22 backend tests**, TypeScript, lint, optimized production build, migrations and dependency checks. See [Phase 5 implementation and complete validation report](docs/phase5.md) for the final executed results, architecture, files changed, manual testing workflow, source anchor/transform/rendering JSON examples, layer ordering, asset preparation/security limits and remaining issues. Existing clothing tests remain part of the suite.

**Actual performance sample:** native inference on 20 blank 640 × 360 test frames measured 35.5ms warm median and 38.9ms warm p95, with ~209.2MB RSS in the isolated benchmark process. This is **not** live webcam FPS or human tracking performance. Camera FPS and live render latency remain unavailable without a camera. [Raw measured benchmark](docs/phase5-benchmark.json). The diagnostics screen can measure decoded camera FPS, tracking FPS, inference/round-trip time, overlay draw CPU time, backend CPU/RSS, system CPU/RAM and optional browser heap on your actual setup.

Phase 5 physical hardware sign-off remains outstanding; Phase 6 software integration is described below.


## Phase 6 — outfit comparison and STEMCity AI Mirror

Use **Capture image → Keep in look gallery**, **Compare → Capture current look**, or the assistant command **Capture this look**. Captures contain the full clothing, color, pattern, hair, grooming, eyewear, accessory and adjustment configuration plus original/customized images from one frozen camera frame. Nothing is captured without an explicit action. The gallery supports rename, favorite, Apply Look, download and deletion. Twenty looks / 60 MB are allowed per session. Refreshing discards session images.

Compare two looks, up to four in a grid, or use the same-frame before/after divider. Select/replace/remove positions, swap, enlarge individual previews, apply a look and export a PNG. Live split uses the existing single camera and tracking stream with independently configured overlay renderers; choose Original, Current or a captured configuration per side, move the divider, freeze/resume, swap and capture. Keep anchors visible: capture refuses incomplete selected overlays. Optional persistent images use browser IndexedDB only after explicit consent; clear/delete controls confirm permanent removal.

The floating **STEMCity AI** button opens text conversation without covering the central mirror. Push-to-talk is off by default. Assistant settings select English/Hinglish, Hindi or automatic text detection, speech input/output, voice, speed, volume and optional LLM. Local-only mode is the default: text commands work without paid services or internet; browser speech is allowed only if it can require on-device recognition. Otherwise use text or enable local Whisper. Turning off local-only mode requires consent before remote audio/text processing. [Browser speech recognition can use remote services](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition).

Examples: **Show me a black blazer**, **Change the shirt to blue**, **Show striped shirts**, **Try short hair**, **Show me a French beard**, **Show round glasses**, **Add a black tie**, **Capture this look**, **Compare these two outfits**, **Show before and after**, **Apply the first outfit**, **Suggest an outfit for an interview**, **Camera band karo**, **Mujhe black blazer dikhao**, **Chashma hatao**, **Is look ko save karo**. A missing color triggers a clarification; “Black”, “Another one” and “Remove it” resolve against confirmed conversation context. Unclear references ask for clarification. A command reports success only after execution succeeds.

Recommendations use local catalogue rules, occasion and stated preferences. Use **Apply Recommendation** to apply available products after backend validation. No face images go to recommendation or language providers. Personality, attractiveness and confidence judgments are excluded.

Existing checkout upgrade:

```powershell
# backend
.\.venv\Scripts\python.exe -m alembic upgrade head
# Restart FastAPI using the daily-development command above.
# frontend
npm.cmd run dev
```

Ports remain hardcoded to **4091** for Next.js and **8000** for FastAPI. Reuse existing servers or stop their specific owned processes before starting replacements; a second server cannot bind the same port.

Optional providers do not add mandatory dependencies:

- **Whisper:** install `faster-whisper` into the backend environment, place a compatible converted Whisper model in `backend/models/whisper`, set `MIRROR_WHISPER_ENABLED=true` and restart FastAPI. Select Local Whisper in assistant settings. Push-to-talk captures transient mono PCM WAV for up to 29 seconds; Finish listening submits it to the configured backend. Models load lazily with local files only and CPU int8. No automatic model download or audio persistence.
- **Local TTS:** install `pyttsx3`, ensure an operating-system voice is installed, set `MIRROR_LOCAL_TTS_ENABLED=true`, restart and select local backend TTS. Browser TTS needs no Python package; local-only mode filters out remote voices. Missing voices fall back to visible text. Optional Python audio packages were not installed or physically validated here; run `pip check` after installing them.
- **Ollama:** install/run Ollama on the backend computer, pull your chosen model, configure `MIRROR_OLLAMA_MODEL` and select Ollama in assistant settings. It uses `127.0.0.1:11434`. Basic commands continue using the local parser.
- **External LLM:** configure `MIRROR_EXTERNAL_LLM_BASE_URL` (HTTPS API base), `MIRROR_EXTERNAL_LLM_MODEL` and `MIRROR_EXTERNAL_LLM_API_KEY` server-side, restart, then explicitly consent to external processing in assistant settings. The adapter uses the OpenAI-compatible `/chat/completions` format. Only text context is sent. LLM replies never directly execute code or actions.

Conversations stay in session memory by default. Optional backend history storage requires separate explicit consent; deletion requires confirmation. Wake phrase detection remains unavailable because no reliable local detector is installed. Browser automatic spoken-language detection is not assumed: Auto parses multilingual text and uses English speech input; select Hindi for `hi-IN` recognition. Supported native Hindi commands and short translated responses coexist with English catalogue names.

**Validation on 8 December 2026:** 92 frontend tests and 39 backend tests passed; TypeScript, lint, production build, migrations, dependency check and actual WebSocket/MediaPipe blank-frame inference passed. This browser reports **No camera found**. The microphone permission/device request timed out after 10 seconds; spoken accuracy and physical microphone capture are unverified. Local browser recognition returned `language-not-supported`; local Windows voices became available after the browser voice list loaded, and the speaking/stop state was exercised, without audible-output sign-off. Interview recommendations were actually applied to a navy City Blazer, rectangular glasses and tie through the running UI. Portrait toolbar bounds were checked at 1080 × 1920. No human alignment or combined real-camera appearance validation is claimed.

The actual 20-frame CPU benchmark measured **34.7 ms warm median / 39.4 ms p95**, ~207.5 MB RSS, on blank 640 × 360 images. This excludes camera, rendering and networking and is not a live-person FPS measurement. [Raw measurements](docs/phase6-benchmark.json).

See [Phase 6 implementation, file inventory, API details, limitations and manual checklist](docs/phase6.md). Its test and sensor results above are historical. Later Phase 7 webcam validation is recorded below; optional model/provider and physical microphone sign-off remain outstanding.

## QA validation (December 2026)

Current results, remaining release gates and raw evidence are in [reports/testing/TEST_SUMMARY.md](reports/testing/TEST_SUMMARY.md). Phase 9 is not implemented. Passing software tests do not certify physical camera alignment, microphone accuracy or photorealistic AI generation.

From `backend`, run `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt`, then `.\.venv\Scripts\python.exe -m pytest --cov=app --cov-branch`. Python correctness lint: `.\.venv\Scripts\python.exe -m ruff check app scripts tests --select E9,F63,F7,F82`. This lint scope checks syntax and undefined/invalid operations; it is not a complete style or static type audit. Use a Node version satisfying the installed tooling's engine range (`^20.19.0 || ^22.13.0 || >=24`); the QA machine's Node 22.12 emitted an engine warning despite passing tests.

From `frontend`, run `npm ci`, `npm run test:coverage`, `npm run typecheck`, `npm run lint`, `npm run build`, `npx playwright install chromium`, then `npm run test:e2e`. Stop development servers on 4091/8000 first. Browser tests refuse to reuse existing servers, create a disposable SQLite database, seed repository-owned art, and use a simulated camera in an isolated Chromium profile. They do not test your physical webcam or microphone. In PowerShell, `$env:MIRROR_QA_DEV='1'; npm run test:e2e` runs the same workflows against `next dev`; remove that environment variable to return to production tests.

For a repeatable blank-frame inference soak, use separate backend terminals: `.\.venv\Scripts\python.exe scripts/qa_server.py --port 8011`, then `.\.venv\Scripts\python.exe scripts/qa_soak.py --seconds 1800 --output ../reports/testing/raw/soak-30m.json`. Replace seconds with 7200/28800/86400 for 2/8/24 hours; these durations require their own execution. The server uses temporary data, not `mirror.db`. Stop it when finished. Raw media and transcripts are never captured by these scripts.

The API accepts `localhost` and `127.0.0.1` Host headers by default. Configure `MIRROR_ALLOWED_HOSTS` explicitly for a trusted deployment hostname, alongside `MIRROR_ALLOWED_ORIGINS`. These checks do not provide user authentication or shared-kiosk isolation; those remain production gates. Keep the API bound to loopback for local development.

## Phase 7 — presentation practice (historical validation)

Upgrade the existing backend with `.\.venv\Scripts\python.exe -m alembic upgrade head`, restart it, and open **Presentation Coach** at [localhost:4091](http://localhost:4091). Migration 0005 extends presentation sessions and adds preferences/practice plans. No new mandatory dependency is required.

Choose an occasion/category, exercise, topic, preparation time, duration, coaching mode and personal targets. For gaze, select **Begin calibration**, look comfortably toward the physical camera with visible eyes, then **Use calibration** after at least 20 valid samples over two seconds. Recalibrate after moving the camera or changing users. Camera-facing gaze is an iris/head estimate, not actual eye contact. Blink naturally; unavailable time is excluded from gaze percentages and displayed separately. Disable any assessment that does not suit your needs.

Practice supports start/pause/resume/end/restart, live and silent modes, head/shoulder/torso feedback, pose-wrist gestures, optional detailed hands, speech metrics, mock interviews and a teleprompter. Optional hands need an explicit `scripts/download_models.py --hands` download. Reports show measurement coverage, aggregate trends, configurable goal scores, improvement suggestions and five-day practice plans. JSON and printable HTML exports are available; **Print / Save as PDF** uses the browser print dialog.

In **Speech Practice**, explicitly start the local microphone and remain quiet for two seconds before speaking. Relative volume, noise, clipping, pitch and pauses are local signal estimates. Reviewed or recognized text adds English/Hindi/Hinglish word/repetition/filler candidates; WPM also needs valid local speaking time. Optional local Whisper shares the same microphone stream. Browser recognition is exclusive, may use remote vendor services, and requires consent outside local-only mode; signal-based levels/pace are unavailable in that alternative mode. The Phase 6 Whisper/TTS/Ollama/external setup above is reused. No paid service is needed for practice controls, local interview questions, manual reviewed text or local audio measurements.

Mock Interview presents one question at a time, supports explicit answer/skip/next, local structure/STAR cue feedback where relevant and optional schema-validated LLM questions. Generate questions before starting timed practice. Teleprompter supports text import, speed/font/manual scroll and confidence-gated voice following. Optional video/audio recording requires separate consent and stays local, with playback/download/delete and a visible recording indicator. History and transcript persistence are separate opt-ins and are disabled by default. Saved report deletion requires confirmation. No raw audio, camera frame or biometric tracking history is automatically saved.

Voice/text examples: **Start eye contact practice**, **Start five-minute presentation**, **Pause practice**, **Resume practice**, **Show presentation report**, **Start mock interview**, **Next question**, **Open teleprompter**, **Scroll script**, **How fast am I speaking?**, **अभ्यास शुरू करो**, **अगला सवाल**, **रिपोर्ट दिखाओ**, **practice jaari rakho**, **script aage karo**. Unavailable measurements return an explanation. These tools do not infer personality, emotions, confidence, honesty or hiring suitability.

**Phase 7 validation:** 129 frontend tests and 50 backend tests passed, plus strict TypeScript, lint, production build, migrations and dependency checks. Native MediaPipe WebSocket inference with optional hands returned ready models and honest no-detection results on a blank frame. In physical Chrome, calibration accepted 120 valid samples and a real 30-second session completed with 226 visual observations, 71% valid gaze coverage and 96.2% estimated camera-facing share of valid gaze time. Scoring was disabled. This verifies the workflow, not accuracy against ground truth. Physical microphone, recording/playback, export completion, deliberate gaze-direction accuracy and long-duration mirror-display checks remain open.

The 20-frame blank-image CPU benchmark measured **31.7 ms median / 36.7 ms p95**, ~207 MB RSS; with optional hands, **42.3 / 66.5 ms**, ~271 MB. These exclude camera/render/network latency and are not live webcam FPS. See [Phase 7 implementation, file inventory, APIs, database changes, providers, measurements and manual acceptance checklist](docs/phase7.md) for full results, privacy settings, troubleshooting and limitations. This is the historical Phase 7 report; current Phase 8 status is above.
