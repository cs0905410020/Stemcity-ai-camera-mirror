# Phase 7 — presentation practice

Implemented on 8 December 2026. Phase 8 has not been started. This phase extends the existing camera, CPU MediaPipe worker, tracking WebSocket, overlay renderer, assistant provider adapters, Zustand state and SQLAlchemy database. No new mandatory package is required.

## Start and upgrade

Run each application independently in a separate PowerShell terminal:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1
```

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open [the mirror](http://localhost:4091). The frontend dev and production scripts explicitly use port 4091. Reuse an existing server rather than opening a second instance on the same port. For first-time dependency/model setup, use the root README. Optional detailed hand tracking requires an explicit one-time download:

```powershell
# From backend; omit this when using only face, body and pose wrists.
.\.venv\Scripts\python.exe scripts/download_models.py --hands
```

The downloaded official Hand Landmarker model was checked with SHA-256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`. Models remain outside version control. CPU execution is supported; GPU acceleration is not validated by this phase.

## Practice workflow

1. Start the existing live mirror and select **Presentation Coach**. Select a practice category, exercise, topic, duration, preparation countdown, language and coaching mode. Measurement settings let users disable any assessment. Natural movement and blinking are expected.
2. For gaze, keep the camera fixed, look comfortably toward its physical lens, keep eyes visible and choose **Begin calibration**. After at least 20 valid samples over two seconds, choose **Use calibration**. Unstable or insufficient samples are rejected. Recalibrate after changing users or camera position; camera stream changes invalidate the reference. Camera offsets, tolerances and opaque-eyewear handling are adjustable.
3. Start, pause, resume, end or restart practice. Live mode shows measured guidance with cooldowns; silent assessment hides live feedback until completion. Guided exercises provide a focus marker, including a moving target. Moving-target hit accuracy is explicitly not measured.
4. Review the report, measured coverage, aggregate trend charts, personal target ranges, optional score and up to three suggested actions. Export JSON or printable HTML. **PDF export uses the browser's Print / Save as PDF dialog**, rather than a server PDF generator.
5. History is off by default. Explicitly enable aggregate history before a session to save its report. Transcript/answer-text storage requires a separate opt-in. Use History to filter dates/categories, view compatible sessions, compare reports and delete saved reports with confirmation. Generate a five-day practice plan from an actual report; optional saved plans support completed-day tracking and deletion.

Practice categories: Job Interview, Public Speaking, Business Presentation, Classroom Teaching, Sales Presentation, Product Demonstration, Group Discussion, Debate Practice, Self Introduction and Custom Practice. Exercises include Camera-facing gaze, Moving target, Focus point, Interview gaze, Public speaking and Custom duration. Gentle/standard/challenging settings are available; user targets remain explicit.

## What the measurements mean

| Measurement | Method and limits |
| --- | --- |
| Camera-facing gaze | Calibrated iris position relative to eye corners/lids plus head orientation. Requires visible eyes, sufficient pixel size, acceptable head angle and agreement between eyes. Outputs camera/left/right/up/down/unavailable. This is **not actual interpersonal eye contact**. |
| Gaze share and bouts | Time-weighted camera-facing share uses only valid gaze time. Unavailable/blink/lost time is separate. Away episodes require at least 0.5 seconds; smoothing and hysteresis limit flicker. Quality is geometric quality, not a calibrated probability. |
| Head and posture | Head rotation from the existing face transform; shoulder/torso angles account for source aspect ratio. Neck offset and torso motion use visible pose landmarks. Forward movement is a relative model-depth proxy, not a measured physical distance or medical assessment. |
| Gestures | Existing pose wrists provide visibility, motion, range and direction-change estimates. Optional Hand Landmarker loads lazily only when selected; detected hands must associate with the primary pose. No semantic gesture, personality or emotion interpretation. |
| Volume and activity | Local Web Audio RMS gives relative dBFS, clipping and noise-floor estimates. Quiet calibration precedes threshold-based voice activity. Internal pauses are gaps of at least 0.4 seconds between voiced intervals. This is not calibrated loudness/SPL or a robust speaker separator. |
| Pitch | Autocorrelation with periodicity gating gives approximate Hz and range. Noise, background voices and octave errors remain possible. No gender, age, emotion or confidence inference. |
| Speech | Unicode English/Hindi/Hinglish tokenization, adjacent repetitions, context-limited filler candidates and punctuation-unit length. WPM needs a transcript plus at least three seconds of estimated voiced time. Recognition-window pace variation requires multiple usable windows; it is not exact word timing. |
| Content | Local interview checks identify possible organization/example/STAR cues where relevant. General content advice requires reviewed text and an optional selected LLM. No automatic grammar, pronunciation, factual correctness or clarity score is fabricated. |

Processing uses the **same camera and face/pose inference result** as the mirror. Coaching flags extend `/ws/tracking`; optional hands add a separate lazy hand model, not another camera or duplicate face/pose inference. Backend returns normalized geometry; the browser aggregates only fresh results. Long scheduling gaps count as unavailable, not observed time. Union visual coverage avoids double-counting overlapping gaze/posture observations. Trends are bounded to 120 aggregate points.

Optional personal practice scoring is off by default. An eligible category needs at least five valid seconds, three samples and 50% session coverage. Speech goals also require at least 20 words and reviewed text or recognition confidence ≥0.6. Low-quality observations are excluded. Scores give full credit inside the user's target range and decline linearly outside; eligible category weights are normalized. Missing categories remain unavailable. These scores do not establish confidence, personality, employability, honesty or presentation quality in general.

## Microphone, speech and providers

Select **Speech Practice**, enable speech measurements for the next session and explicitly start the local microphone. Remain quiet for two seconds, then speak. Stop/mute releases microphone resources. Permission requests time out with an error rather than leaving the interface blocked.

Local audio analysis and optional local Whisper share one stream through existing microphone ownership. Browser speech recognition is an **exclusive alternative**, preventing a second simultaneous microphone pipeline; signal-based levels/pace and audio recording are unavailable in that mode. Manual reviewed text remains usable when recognition is unavailable. Assistant speech is excluded from audio measurements and recognition is interrupted to prevent feedback loops.

Reused providers:

- Browser speech recognition with English/Hindi selection: availability depends on browser/OS. Vendor recognition may send audio remotely, so local-only mode blocks it without explicit external-processing consent.
- Optional local Whisper: install `faster-whisper`, provision a local model, set `MIRROR_WHISPER_ENABLED=true` as described in the README. Transient bounded WAV chunks go only to the configured backend. Native inference does not share the tracking worker.
- Browser speech synthesis, filtered to local voices in local-only mode; optional `pyttsx3` backend TTS uses `MIRROR_LOCAL_TTS_ENABLED=true` and installed OS voices. Missing output falls back to visible text.
- Local command parser and local interview question bank work without an LLM or paid service.
- Optional Ollama uses the existing server-side configuration. An optional OpenAI-compatible HTTPS provider uses server-side keys and explicit external text-processing consent. Presentation requests are separate from the tracking WebSocket, have bounded concurrency/timeouts and cannot execute code or unrestricted actions.

Provider interfaces/adapters are reused from Phase 6 rather than replaced. Actual Whisper, Ollama, external LLM and local Python TTS inference were **not executed** in this validation; mocked adapter tests do not establish provider availability.

## Interview, teleprompter and recording

Generate an interview before starting the timed practice session. Eight banks cover General HR, Technical, Management, Sales, Teacher, Student, Leadership and Custom role. Role, experience, industry, difficulty and question count are configurable. One question is presented at a time; answer or explicitly skip before advancing. Relevant behavioral questions receive labeled local STAR cue checks and an outcome follow-up when applicable. Timings measure the explicit answer window, including reading/editing, not exact speaking duration. Optional LLM question JSON is schema-validated; failure returns to the honestly labeled local bank. Silent mode defers feedback.

The teleprompter accepts pasted text or plain `.txt` up to 100 KB / 20,000 characters. It supports speed/font controls, manual scrolling, pause/resume, paragraph highlighting and progress. Voice following requires supplied recognition confidence ≥0.75 and four matching words; otherwise manual scrolling remains available. The script is excluded from screenshots/recordings.

Optional recording requires a separate explicit confirmation for video/audio/both. MediaRecorder uses the existing camera and composed virtual layers and reuses the audio stream where available. It does not record the UI or teleprompter. Pause/resume, playback, local download and deletion are supported; recordings stop with practice completion and are bounded to 100 MB. A visible recording/paused indicator replaces the no-recording claim. No recording upload or default persistence is implemented. Physical recording/playback is still a manual acceptance check.

## Voice commands

Commands use the existing validated allowlisted registry, with `practice_control`, `interview_control` and `teleprompter_control` intents. Success is announced only after execution confirms it. Examples:

| Purpose | Examples |
| --- | --- |
| Practice | “Start eye contact practice”, “Start five-minute presentation”, “Pause practice”, “Resume practice”, “Stop practice” |
| Review | “Show presentation report”, “Show practice history”, “How fast am I speaking?”, “Suggest my next exercise” |
| Interview | “Start mock interview”, “Give interview question”, “Next question” |
| Script | “Open teleprompter”, “Scroll script”, “Slow down script”, “Pause teleprompter” |
| Hindi | “अभ्यास शुरू करो”, “अभ्यास रोको”, “अगला सवाल”, “रिपोर्ट दिखाओ”, “मेरी बोलने की गति बताओ” |
| Hinglish | “practice shuru karo”, “practice jaari rakho”, “agla sawaal”, “script aage karo”, “meri report dikhao” |

Camera, clothing, comparison and other Phase 6 commands remain available. Text commands provide the offline fallback; speech recognition itself depends on the selected installed provider. Unsupported/ambiguous commands and unavailable metrics return explanations, not invented results.

## API and database changes

All routes use `/api/v1/presentation`:

| Routes | Operations |
| --- | --- |
| `/session/start`, `/session/{id}/pause`, `/resume`, `/end` | POST lifecycle; the latter three suffixes share `/session/{id}` |
| `/sessions`, `/session/{id}`, `/session/{id}/report` | GET bounded ephemeral sessions, details or aggregate report |
| `/session/{id}` | DELETE; persisted deletion requires `confirm=true` |
| `/history`, `/trends` | GET stored reports with date/category filters or category trend metadata |
| `/settings`, `/goals` | GET/PUT validated preferences and personal goals |
| `/interview/start`, `/interview/answer`, `/interview/next-question`, `/interview/end` | POST local/optional-provider interview flow |
| `/practice-plan`, `/practice-plans`, `/practice-plan/{id}` | POST generation, GET saved plans, PUT progress, DELETE confirmed saved plan |
| `/session/{id}/analyze` | POST reviewed transcript for optional provider content advice |

Migration **0005** extends existing `presentation_sessions` with public ID, category and completion time plus indexes. It adds only `presentation_settings` and `presentation_practice_plans` JSON-backed tables. Existing session report JSON holds metrics/goals/interview aggregates; no redundant per-frame tracking or biometric table is added. SQLite remains the initial database with SQLAlchemy/Alembic-compatible architecture.

Default sessions/interviews live in bounded process memory (100 each; two-hour expiry is pruned on new session creation). Restarting the backend loses unsaved data. History opt-in writes aggregate reports; separate transcript consent controls raw answer/transcript storage. No raw frame, continuous landmark stream or audio is written by default. Request schemas reject unknown actions/metrics, invalid bounds, nonfinite values and excess aggregate coverage. Request sizes and existing rate limits apply. General requests are 64 KB, session completion up to 128 KB and enabled transcription up to 3 MB.

## File inventory

New backend functionality: `app/services/presentation/{measurements,head,sessions,reports,interview}.py`, `app/services/hand_tracking.py`, `app/schemas/presentation.py`, `app/api/routes/presentation.py`, migration `0005_presentation.py` and `tests/test_presentation.py`.

Backend integration changes: `main.py`, tracking service/schema, entity models, system status, request limits, assistant schemas/parser/provider prompts and bounded LLM concurrency, model-download/benchmark/smoke/schema-export scripts and migration tests.

New frontend functionality: `src/components/presentation/{presentation-coach,practice-setup,live-coaching,practice-report,performance-history}.tsx`; `src/hooks/use-{presentation-session,presentation-audio,mock-interview,teleprompter,session-recording}.ts`; `src/services/presentation/{calibration,metrics,speech-analysis,audio,commands,teleprompter,export}.ts`; presentation store/types/CSS and their focused tests.

Frontend integration changes: mirror root/toolbar/stage, tracking hook/flags/types, shared virtual renderer composite method, assistant speech/confidence/cancellation/command integration, central API timeouts and snapshot types. Shared JSON command/intent registries and generated API schemas are extended. This inventory describes Phase 7; the working tree also contains earlier Phase 4–6 changes.

## Executed validation

Validated on this Windows workstation on 8 December 2026:

- Frontend: **129 tests across 30 files passed**, strict TypeScript passed, ESLint passed and production build passed. Includes prior tracking/overlay/comparison/assistant regression tests and new calibration, valid-duration metrics, multilingual commands, speech analysis, teleprompter matching, report escaping/formatting, lifecycle and recording-consent tests.
- Backend: **50 tests passed**, including geometry/unavailable handling, scoring coverage, lifecycle/history/privacy, interview flow/schema fallback and migration checks. `pip check` and `alembic check` passed; migration 0005 was applied. Local async/native integration checks require the execution environment to permit them.
- Real MediaPipe WebSocket smoke: face/pose/optional-hand models returned ready on a blank image; detections were empty and gaze/posture unavailable. The final measured processing time was 379.4 ms (an earlier successful run was 355.9 ms). Reload-interrupted smoke attempts were retried successfully; no fabricated landmark fixture is called live inference.
- Running browser UI: start rejected missing gaze calibration; sensor-disabled practice auto-completed with unavailable metrics and no score; pause/resume/end worked. Physical Chrome webcam showed a real live person and aligned approximate eyewear; lost/uncertain tracking produced explicit unavailable guidance.
- **Controlled physical webcam session:** calibration accepted **120 valid samples**. A real **30-second** practice auto-completed with **226 visual observations**, **30.0 s union visual coverage**, **71% gaze coverage** and **96.2% estimated camera-facing share of valid gaze time**. Scoring was disabled. These observations verify data flow and report generation, not gaze/pose accuracy against ground truth. A bystander warning also appeared during parts of the check; multi-person association needs further physical testing.
- JSON/HTML report generation and escaping are unit-tested. An in-app-browser download-event wait timed out; actual OS download and Print/Save as PDF completion are **not signed off**.
- Local interview UI was exercised with two questions, a typed test response, explicit skip and completion; it showed labeled structure cues and did not assess a skipped answer. Teleprompter test text displayed and manual scroll advanced to 120 px, then the script was hidden. At 1080×1920 the document width remained 1080, the bottom toolbar fit inside the viewport and its buttons measured 45–65 px tall. This is a browser layout check, not physical display acceptance.
- Physical microphone attempt: Chrome offered two microphones with a headset selected. The first request timed out while awaiting permission; one-time permission was granted and startup retried. Native computer-control observations then failed, so stream acquisition, signal levels and final microphone release could not be confirmed. Use **Stop / mute microphone** in Chrome after the check. No transcription or recording was enabled, and no microphone accuracy result is claimed.
- Physical speech accuracy, local recording/playback, full-body garment alignment, deliberate gaze directions, hand gestures, long-duration stability and target 36-inch display interaction remain manual checks. No microphone audio, camera photo or recording was saved for this report. Earlier Phase 6 browser sensor limitations remain historical; the later Chrome webcam check above supersedes its camera-unavailable result.

CPU benchmark used 20 blank 640×360 frames, not human webcam footage:

| Configuration | Cold ms | Warm median / p95 ms | RSS MB | Throughput |
| --- | --- | --- | --- | --- |
| Face + pose + coaching | 1149.5 | 31.7 / 36.7 | 207.44 | 33.05 frames/s |
| Plus optional hands | 1189.3 | 42.3 / 66.5 | 270.97 | 23.64 frames/s |

Raw files: [baseline](phase7-benchmark.json), [hands](phase7-hands-benchmark.json). CPU was approximately one fully used core. These exclude browser rendering/camera/network latency and do not promise live-person FPS. The controlled report observation rate was about 7.5 observations/s; it is not a camera-preview FPS benchmark.

Reproduce software checks:

```powershell
# frontend
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
# backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m alembic check
.\.venv\Scripts\python.exe scripts/export_contracts.py
# Running backend required:
.\.venv\Scripts\python.exe scripts/smoke_tracking.py --coaching --hands
.\.venv\Scripts\python.exe scripts/benchmark_tracking.py --coaching
.\.venv\Scripts\python.exe scripts/benchmark_tracking.py --coaching --hands
```

## Remaining acceptance and Phase 8 gate

- Perform deliberate toward/left/right/up/down gaze trials, blinks, glasses/occlusion, camera offset changes, person changes and tracking loss. Compare estimates against the user's intended direction; do not label this a clinical accuracy test.
- Check standing shoulder/torso alignment and gestures with sufficient framing, optional hands on/off and bystanders. Validate all clothing/grooming/accessory combinations on a physical subject; software regressions alone do not prove visual fit.
- Test microphone allow/deny/unplug, quiet calibration, speech/pause/noise/clipping estimates, assistant interruption and stream release. Verify English/Hindi/Hinglish recognition with each actually installed provider and compare words to a reviewed transcript.
- Exercise interview answers/skips/follow-ups, silent mode, prompter manual/voice-follow behavior, consented recording/pause/playback/download/delete and report JSON/HTML/PDF export in the target browser.
- Validate 1080×1920 portrait touch/keyboard interaction and a ten-minute session on the actual mirror machine; record live FPS/round-trip latency/CPU/RSS. Test history/transcript opt-in and confirmed deletion across restart.
- Optional providers require their own installation/inference/network/privacy tests. Web Audio currently uses a supported ScriptProcessor fallback (deprecated API); migration to AudioWorklet and optimized signal analysis are future optimization work.

Available software validation is complete. Physical microphone, accuracy, display and long-run acceptance remain open; Phase 7 is not fully hardware-signed-off. Phase 8 work has not begun.
