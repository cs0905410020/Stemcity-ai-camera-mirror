# Phase 6 implementation and validation

Recorded 8 December 2026. Phase 7 has not been started. Software checks pass; physical camera/microphone sign-off is incomplete.

## Implemented behavior

- Session gallery stores a unique ID, paired original/customized PNGs, name, complete selected product metadata, clothing color/pattern, hair color, beard/moustache, eyewear/accessories, custom overlay adjustments, timestamp and favorite flag. Capture is explicit, bounded to 20 looks / 60 MB; URLs are revoked on deletion. Original and customized images use one frozen camera frame and matching cover crop. The existing renderer refuses capture when selected layers lack assets or fresh required anchors.
- Rename, favorite, restore, download and delete; optional persistent browser IndexedDB requires consent. Permanent image removal and clearing saved data require confirmation. Restore validates every selected product through the existing configuration endpoint before changing the current selection. A failed product validation leaves the current appearance unchanged.
- Dedicated Compare mode offers two-look side-by-side, up-to-four grid, paired original/customized slider, per-position replacement/removal, swap, fullscreen individual previews, compact product/color/pattern details, Apply Look and exported comparison PNGs. Capturing successive looks selects the latest two for previous/current comparison.
- Live split has independent Original, Current or saved-look configurations. It copies the existing video once per animation frame and renders both sides from that same source and timestamp, using the existing tracking result and shared asset cache. No second camera or model is initialized. It supports divider, side swap, validated freeze/resume and capture. Normal overlay drawing pauses during live comparison. Captured-image comparison retains framing using contain sizing; it never stretches people to match different aspect ratios.
- Rule-based occasion recommendations cover Casual, Office, Business meeting, Interview, Presentation, Party, Wedding, Formal event and Everyday wear. Outputs include available garment, colors, eyewear, accessory, alternative and explanation; Apply Recommendation uses normal configuration validation and retains current grooming. Rules use catalogue categories and preferences. Comparing formality uses garment metadata only. Recommendations are simple conventions, not personalized fashion expertise or analysis of a person's face.
- STEMCity AI Mirror provides compact floating chat, push-to-talk, transcription, animated activity states, suggested commands, language/provider/voice/speed/volume controls, repeat, speech interruption, mute/unmute, cancellation, clear and end. The central mirror remains visible. Local command execution does not need an LLM. Responses describe actual selection changes; permission or unavailable-product failures are surfaced instead of announcing success.
- Command phrases and translation rules are shared between Python and TypeScript. Runtime allowlists validate intent, fields, parameter ranges, enums and product availability. LLM text cannot become arbitrary JavaScript, SQL, Python, shell execution or unrestricted API calls. Browser UI operations execute only in the allowlisted frontend executor. `/assistant/command` validates a proposal and explicitly reports `validated_not_executed`.

## Providers and privacy

| Provider | Implemented integration | Default / actual validation |
| --- | --- | --- |
| Local intent parser | Shared English/Hindi/Hinglish rules and session references | Enabled; tested without network calls |
| Browser STT | Web Speech API, one recognition request at a time | Off; local-only requires `processLocally`; actual local attempt returned `language-not-supported` |
| Local Whisper STT | Lazy `faster-whisper`, CPU int8, preinstalled local model only; transient mono PCM WAV up to 29 seconds | Disabled; adapter and invalid-audio/fallback paths tested; no installed-model or physical speech accuracy claim |
| Browser TTS | Browser speech synthesis, local-voice filtering, selection/speed/volume and cancel | Available Windows English voices after asynchronous voice loading; speaking/stop UI exercised; audible output not verified |
| Local TTS | Lazy `pyttsx3`, temporary WAV cleaned after response, browser playback | Disabled; optional engine/OS voices not exercised |
| Ollama | Async fixed-loopback chat adapter with bounded reply/history and timeout | Optional; no model/server installed or inference validation claimed |
| External LLM | Server-side HTTPS OpenAI-compatible chat adapter, keys in backend environment | Disabled; no credentials used or external requests made |
| Wake phrase | Settings reject enabling without a reliable local detector | Unavailable; no continuous recording |

Browser speech may use a remote service. The app checks on-device support before opening recognition in local-only mode. Turning off local-only processing requires explicit consent; remote voices/providers require that setting. See [MDN speech recognition privacy and compatibility](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition). “Auto” accepts multilingual text; it does not pretend to provide browser spoken-language auto-detection. Choose Hindi for Hindi recognition. Hinglish is normalized to the same command intents. Hindi responses translate common actions/clarifications while catalogue names remain English.

Audio is never stored automatically. Whisper records only after explicit push-to-talk and submits transient audio to the configured local backend; cancel drops the buffer and releases tracks. A microphone lease prevents diagnostic/recognition streams from overlapping. Speaking cancels recognition so assistant speech is not treated as a command. Mute/cancel closes the microphone owner. The explicit microphone diagnostic requests a device without recording/uploading and stops after three seconds, or reports an unanswered permission request after ten seconds.

Conversations default to bounded browser memory (40 messages) and optional backend memory (24 messages per session, 100 sessions, 30-minute expiry). Server LLM requests include at most 12 prior server-handled messages. Local command dialogue resolves previous action, pending color, occasion and current look count; it is a small deterministic resolver, not general conversational reasoning. Ambiguous references request clarification. Optional database history requires explicit consent and records backend-handled chat only; local-only frontend commands are not uploaded for history. Clear/end controls discard browser conversation; use the confirmed session DELETE endpoint to remove explicitly persisted backend history.

Image persistence is browser-local and never uploaded by gallery operations. Backend outfit/comparison APIs store configuration metadata only, requiring `storage_consent: true`; there is no image upload endpoint. IndexedDB consent lasts only for the current browser session; loading existing saved images also requires opt-in. Revoking consent stops further persistence but leaves saved images until explicitly deleted. Keep FastAPI loopback-bound. Authentication, TLS termination and multi-user isolation are not included for an internet-facing deployment.

Write APIs enforce configured origins, a 64 KB body limit and 120 mutations per minute per client IP. Transcription allows at most 3 MB, mono 16-bit PCM WAV, 8–48 kHz, maximum 30 seconds. Heavy providers are lazy, speech work runs off the request loop under one bounded processing slot, and optional requests have cancellation/timeouts. Cancellation prevents late browser execution; a native Whisper inference already running may finish before its backend processing slot is released.

## Commands

The source of truth is `shared/api-contracts/commands.json` and `intent-rules.json`. Typical supported phrases:

| Group | Examples |
| --- | --- |
| Clothing | Show me a black blazer; Try a white shirt; Change the shirt to blue; Show striped shirts; Try another jacket; Make the shirt wider; Reset clothing adjustments; Remove the jacket |
| Grooming | Try short hair; Show me a different hairstyle; Change my hair color to brown; Show me a French beard; Remove the moustache; Reset my hairstyle |
| Eyewear/accessories | Show round glasses; Try black sunglasses; Change the frame color (then answer a color); Remove my glasses; Add a black tie; Show another accessory; Add matching glasses |
| Comparison | Capture this look; Save this outfit (session only); Compare these two outfits; Show my previous outfit; Apply the first outfit; Apply the second outfit; Show before and after; Swap comparison sides; Show my favorite outfits |
| Recommendations | Suggest an outfit for an interview; What should I wear for a meeting?; Which outfit looks more formal?; Suggest matching glasses; Give me another color combination |
| Mirror | Start/Stop the camera; Open grooming/eyewear/comparison; Hide/Show controls; Enter/Exit fullscreen; Clear all accessories; Reset my look |
| Assistant | Stop speaking; Mute the microphone; Repeat response; End conversation; Clear conversation |
| Hinglish | Mujhe black blazer dikhao; Shirt ka colour blue karo; Dusra hairstyle dikhao; Chashma hatao; Is look ko save karo; Dono outfits compare karo; Interview ke liye outfit suggest karo; Camera band karo |
| Hindi | कैमरा बंद करो; मुझे काला ब्लेजर दिखाओ; चश्मा हटाओ; इस लुक को सेव करो; दोनों लुक तुलना करो |

“Show me a blazer” asks a color; “Black” completes that pending action. “Another one” reuses the last applied item category/color; “Remove it” resolves that confirmed item. “Make it darker” uses the confirmed item when available. Generic “This one” / “Same color” asks which item should receive the selection. Unsupported catalogue requests fail visibly. Fullscreen can be blocked by browser user-activation rules; the physical button/F11 remains available. Removing existing real hair/beards is not supported by additive 2D overlays.

## APIs and database

Migration **0004**, on top of 0003, preserves existing data and adds favorite/created/updated fields to `saved_outfits`, and tables `outfit_comparisons`, `assistant_settings`, `assistant_sessions`. No raw audio, image or biometric columns are introduced. Existing records can retain null dates; new ORM records set timestamps. SQLite is used with SQLAlchemy-compatible types.

| Path | Methods / behavior |
| --- | --- |
| `/api/v1/outfits` | GET, POST configuration-only with storage consent |
| `/api/v1/outfits/{id}` | GET, PATCH name/favorite, DELETE with `?confirm=true` |
| `/api/v1/comparisons` | GET, POST 2–4 distinct existing outfit IDs with storage consent |
| `/api/v1/comparisons/{id}` | GET, DELETE with confirmation |
| `/api/v1/assistant/chat` | POST text + validated context; no browser action execution |
| `/api/v1/assistant/command` | POST structured action validation; not execution |
| `/api/v1/assistant/recommend` | POST occasion/preferences/current look context |
| `/api/v1/assistant/providers` | GET configured adapter presence, not a guarantee of model readiness |
| `/api/v1/assistant/settings` | GET, PUT `{settings, confirm_external_processing, confirm_history_storage}` |
| `/api/v1/assistant/sessions/{id}` | DELETE; permanent stored history requires `?confirm=true` |
| `/api/v1/assistant/transcribe` | POST raw `audio/wav`, optional `?language=en|hi|auto`; route exists only when Whisper is enabled |
| `/api/v1/assistant/synthesize` | POST `{text}` → WAV; route exists only when local TTS is enabled |

Tracking remains independent on `/ws/tracking`. Assistant HTTP requests do not replace, restart or add tracking inference. LLM replies currently arrive as bounded complete messages rather than streaming tokens. Optional provider setup and full run commands are in the root README and `backend/.env.example`.

## Phase 6 files

New frontend modules:

- `types/outfits.ts`, `types/assistant.ts`; `stores/outfits.ts`, `stores/assistant.ts`.
- `services/outfit-storage.ts`, `services/look-configuration.ts`, `services/comparison.ts`.
- `services/assistant/{intent,executor,recommendation,response,speech,microphone-session}.ts`.
- `services/rendering/{look-source,live-comparison-renderer}.ts`.
- `hooks/{use-outfit-capture,use-saved-outfits,use-outfit-comparison,use-live-comparison,use-assistant-context,use-mirror-commands,use-voice-assistant}.ts`.
- `components/comparison/{outfit-gallery,outfit-comparison,comparison-toolbar}.tsx`.
- `components/assistant/{voice-assistant,microphone-check,speech-provider-status}.tsx`; `app/phase-six.css`.
- Tests alongside parser, speech, gallery store, comparison export/slider/live rendering, restoration, assistant cancellation and microphone diagnostic modules.

Extended frontend files: `mirror.tsx`, `mirror-toolbar.tsx`, `mirror-stage.tsx`, `capture-preview.tsx`, `virtual-overlay.tsx`, `virtual-overlay-renderer.ts`, `face-overlay-renderer.ts`, `use-camera.ts`, `use-mirror-capture.ts`, `use-asset-catalogue.ts`, `stores/mirror.ts`, `types/assets.ts`, `types/snapshot.ts`, `services/api.ts`, `app/layout.tsx`, `next.config.ts`. The shared command directory is included in Turbopack's monorepo root.

New backend files: `api/routes/{assistant,outfits}.py`, `schemas/assistant.py`, `services/outfits.py`, `services/assistant/{intent,recommendation,providers,conversation}.py`, `core/request_limits.py`, migration `0004_comparison_assistant.py`, `tests/{test_phase6,test_assistant_limits}.py`. Extended `main.py`, `models/entities.py`, `core/config.py`, `api/routes/system.py`, `tests/test_migrations.py`, `backend/.env.example`. Shared files: `commands.json`, `intent-rules.json`. Documentation: README, this report, architecture/validation updates and the raw Phase 6 benchmark. Earlier uncommitted Phase 4/5 work was retained.

The components group related UI responsibilities instead of generating empty one-file wrappers for every suggested component name. No new mandatory npm/Python packages were introduced for Phase 6. Existing camera, tracking, smoothing, layer ordering, catalogues, styles, database and capture are reused.

## Executed checks

| Check | Actual result |
| --- | --- |
| Frontend unit/component suite | 92 passed, including existing tracking/overlay regressions |
| TypeScript strict validation | Passed |
| ESLint | Passed, no warnings |
| Optimized Next.js production build | Passed |
| Backend suite | 39 passed; one existing Starlette/httpx test-client deprecation warning |
| Alembic upgrade/check | Head 0004; no new schema operations detected; migration preservation test passed |
| Backend `pip check` | No broken requirements |
| Real running WebSocket | Face and pose models ready; blank frame correctly returned no landmarks; measured cold request processing 1100.9 ms |
| Native CPU benchmark | 20 actual blank 640×360 frames; warm median 34.7 ms, p95 39.4 ms, cold 1257.3 ms, RSS 207.46 MB, process CPU 102.22% where one core=100%. See raw JSON |
| Running browser catalogue/commands | Hinglish black-blazer selection worked; Interview recommendation applied navy City Blazer + rectangular glasses + tie after successful configuration API calls |
| Portrait / landscape UI | Browser checked at 1080×1920 and 1280×720; portrait toolbar top 1811 / bottom 1908 within a 1920-pixel page; no browser error/warn logs in the final inspected session |
| Actual webcam | Start returned “No camera found”; no real human alignment, composite appearance or live camera FPS result |
| Actual microphone | Device permission request did not resolve within 10 seconds; diagnostic reported timeout and cleaned up any late stream. No physical audio capture / recognition accuracy sign-off |
| Browser local STT | `language-not-supported`; manual text fallback remained usable |
| Browser TTS | Windows local English voices discovered; speaking and stop controls exercised. Audible output and Hindi voice installation unverified |

Canvas, microphone-denial and speech provider tests use fixtures/mocks for deterministic unit validation. They are not hardware tests. Blank-frame native measurements exclude camera, WebSocket round trip, human detections and browser rendering. No live 15–30 FPS performance claim is made. Two live overlay renders add draw work but do not duplicate inference; actual mirror CPU/render latency requires the target hardware. Optional installed Whisper/Ollama/local TTS/external LLM end-to-end performance has not been measured.

## Manual hardware acceptance and remaining limitations

1. Open localhost in a webcam-capable browser. Allow camera access; start/stop/switch devices and unplug/reconnect. Record the real camera and tracking FPS, round-trip latency, draw time, CPU/RSS/heap with diagnostics.
2. In good light, apply clothing, hair, beard, moustache, eyewear, earrings/headwear and a tie/necklace together. Check frontal, side-turn, lean, shoulder motion, distance, partial face/torso loss, recovery, transparency and ordering. Record visible failures; additive sample art is approximate and not realistic fitting or hair replacement.
3. Capture and inspect original/customized paired images at matching framing. Rename/favorite, restore every adjustment, download, select 2/4, replace/remove/swap, enlarge and export. Verify before/after divider alignment. Enable persistent local storage, refresh/load, revoke consent and permanently delete with confirmation.
4. In live split verify both sides move identically from one camera; compare independent saved/current configurations, divider, swap, freeze/resume and export. Test missing anchors and failed assets: no complete-look capture should silently omit a selected layer.
5. Use local microphone diagnostic, deny/allow permission, mute, close and stop. Verify operating-system microphone activity stops. In a speech-capable browser test English, Hindi and Hinglish; distinguish grammar recognition from transcription accuracy. Install appropriate language packs/voices as needed.
6. Interrupt TTS with push-to-talk, stop, repeat, cancel an in-flight provider request, close/reopen, issue contextual and ambiguous follow-ups, request unavailable items and arbitrary-code-like text. Confirm no action is falsely announced.
7. Test basic commands with internet disconnected while localhost frontend/backend stay running. Then exercise each optional configured provider separately with consent visible, monitor latency while tracking runs, and verify no camera image enters those requests. No paid provider is required.
8. Run on the actual 36-inch portrait display at 1080×1920/100% scale and record touch reach, readable text, fullscreen policies and sustained thermal/CPU behavior.

Speech availability varies by browser, OS and language pack. Local Whisper uses the browser's compatible ScriptProcessor capture fallback; an AudioWorklet adapter can replace it through the provider interface later. Local rules cannot understand unrestricted conversation, analyze unselected physical clothes, or infer actual fit, attractiveness, emotions, personality or confidence. One virtual garment occupies the clothing slot; a separate simultaneously selected shirt and blazer is not supported. “Does this shirt match my blazer?” therefore provides occasion/style coordination guidance, not invented analysis of two selected garments. Static original/customized comparison is accurate to one captured source frame; separate historical snapshots naturally contain different poses.

Phase 6 software is ready for the manual acceptance checks above. Physical mirror sign-off and optional provider execution remain open; do not treat those as passed or start Phase 7 on that basis.
