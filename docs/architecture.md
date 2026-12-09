> Phase 5 update: see [current implementation, webcam workflow and measured results](phase5.md). Earlier phase details below remain as historical foundation checks.

# Architecture and implementation scope

## Phase 8 optional inference boundary

The default camera, MediaPipe worker and source-coordinate overlay pipeline remain intact. Enhanced rendering adds a triangular body mesh and bounded garment-only brightness filter; person masks are refined from existing inference. Base/outer clothing configuration is reused by live/saved render sources and capture/restoration.

AI still inference uses separate provider adapters and cancellable processes, a bounded queue, private session tokens and temporary assets. Torch/ONNX dependencies are isolated from the web venv. Input files are removed before completion is exposed; results expire. Remote providers require session and generation image consent. No continuous frame stream goes to diffusion models.

Migration 0006 adds manufacturer size charts. Jobs/results/settings remain ephemeral. The model registry tracks source and dependency licenses; the bundled FASHN parser blocks commercial local/self-hosted use. Phase 8 remains partial without genuine model inference or a deployed worker. See [Phase 8 details](phase8.md).

## Phase 7 presentation extension

Coaching geometry is computed from the existing face/pose worker and returned in the existing timestamped tracking envelope. Optional hands load lazily on request. Browser calibration, fresh-result aggregation and bounded trend buffers feed a separate REST session/report API; speech/provider work never runs on the tracking worker. The shared microphone lease prevents overlapping browser/local capture. Optional Whisper consumes bounded chunks of the local audio stream, while browser recognition owns the microphone exclusively.

Presentation state, interview flow, teleprompter and local MediaRecorder capture are independent modules integrated into the existing mirror. Reports reuse presentation session JSON; migration 0005 adds only opt-in settings/plans and session lookup fields/indexes. Ephemeral sessions are bounded, reports default to unsaved and transcript persistence requires separate consent. Export contains aggregates rather than camera images. See [Phase 7 architecture, APIs, measurements and acceptance limits](phase7.md).

Phases 1–7 are implemented in software, with physical acceptance limits documented per phase. Clothing/grooming/accessories remain approximate 2D previews. Comparison, voice and presentation practice reuse the original camera/tracking pipeline. The application makes no personality, emotion, confidence, attractiveness or actual eye-contact judgments.

## Capture and tracking

The browser owns a preferred 1280 × 720 stream and displays it locally using `object-fit: contain` plus one horizontal mirror. A separate canvas sends unmirrored JPEG frames bounded to 640 × 480 (at most 640px per side). Target tracking is configurable; the client allows one outstanding frame and checks WebSocket buffered bytes. Video playback never waits for backend inference.

The existing `/ws/tracking` validates Origin, message/envelope size, finite timestamps, increasing IDs, base64, JPEG dimensions and decoded limits. Each connection owns a one-frame replacement queue and one dedicated CPU executor. Inference is serial within a connection, independent of the FastAPI event loop. Model initialization is lazy; disconnect serializes model close after any in-flight inference. Uvicorn adds the documented 450KB transport limit and queue limit of one. No raw frame payload is saved, logged or forwarded to cloud services.

Face and pose Tasks request up to three candidates. `PrimaryPersonSelector` follows a torso/shoulder center with a spatial gate and one-second loss timeout. Model result ordering can change without immediately changing the primary. The selector does not perform biometric identification, and crossing/overlapping people remain ambiguous. Face association uses proximity to the selected body's nose.

Structured results include IDs/timestamps, processing time, unmirrored normalized landmarks, model state, candidate count and transient primary generation. Face confidence is null because the task does not expose it. Pose confidence is the average visibility, not a probability about a person. Head Euler angles are geometric estimates, not gaze. Coordinates can be outside the image.

`useLandmarkSmoothing` uses a time-based EMA on valid points. Empty/low-visibility results are invalidated immediately; primary changes and time gaps reset it. Results older than 1.2 seconds are discarded, overlays clear after 700ms without results, and requests stall out after 15 seconds. Reconnect uses exponential backoff up to 15 seconds. Camera switch restarts transport state, while stop/unmount releases browser tracks, timers and sockets. Permission results arriving after stop are discarded.

## Clothing and rendering

`ClothingCatalogueService`, `GarmentConfigurationService` and `VirtualTryOnService` use the existing SQLAlchemy session dependency. `GET /clothing` filters categories and active state. `POST /tryon/configure` validates available colors/patterns and finite bounded adjustments; no user image is accepted. The browser fetches its catalogue once per load/retry, renders adjustments locally and debounces/cancels configuration validation requests. Assets load through the configured local backend with anonymous CORS so screenshots stay origin-clean.

`useGarmentTransform` exposes the pure, independently tested affine mapping. Four normalized asset shoulder/hip anchors define the shoulder and torso basis. Observed shoulders determine span, neck midpoint and rotation; shoulder/hip midpoints determine height and tilt. Per-item scale/offset metadata and user customization adjust that mapping without garment-specific branches. Missing/offscreen/low-visibility anchors and extreme side views hide clothing rather than holding a stale garment.

`VirtualOverlayRenderer` interpolates the transform on animation frames in native-camera coordinates. Its canvas uses the same contain rectangle as video, preserving aspect ratio at every viewport size, then mirrors exactly once. `GarmentRenderer` caches up to twelve image entries and twelve color/pattern textures, preserving original grayscale folds/seams with luminance multiplication and silhouette masks. Resize observers, animation frames, caches and image/mask callbacks are cleaned up on unmount. Frequent tracking results do not re-render the full React interface.

Layers: camera → garment → optional restored forearm/hand regions → optional developer landmarks → necessary guidance → controls. Diagnostics are hidden by default. `useMirrorCapture` invokes the same engine and native-coordinate transform, drawing only the mirrored video, garment and supported occlusion. No UI or diagnostic layer is captured. Preview URLs remain in memory and are revoked on replacement/delete/unmount; Save locally explicitly downloads a PNG. There is no server screenshot store or upload.

## Experimental occlusion

Frame input optionally requests segmentation, off by default. Toggling the UI option reconnects the existing transport; the pose task lazily enables segmentation output. Only the selected person's thresholded 160px-wide mask is encoded as PNG metadata. This derived mask is ephemeral and never recorded. It describes person/background, not body parts.

The frontend intersects highly visible forearm/hand capsules with the primary-person mask and restores current video only inside those regions. Restoration is disabled after 250ms frame age. Coarse edges, sleeves and temporal mismatch can produce errors. Exact finger, hair, garment depth and arm segmentation are unsupported. The live preview intentionally continues rather than being delayed to match inference.

## Persistence and boundaries

Revision 0001 defines the eight original tables; revision 0002 adds clothing metadata without replacing the schema. The explicit idempotent seed writes only original development catalogue items. Mirror preferences are user-written. SQLite is the default; SQLAlchemy types and repositories remain PostgreSQL-compatible with an appropriate driver/URL. Migrations are explicit. No raw-frame or biometric database records exist.

Face/body/tracking services remain synchronous, independently callable inference units. The transport constructs them via injectable `app.state.tracking_factory`. Clothing configuration/rendering does not create a second tracking pipeline. Future grooming, accessory, voice and presentation services should consume the same contracts. Photorealistic warping, drape and depth require additional models and are not implied by this implementation.

## Operations and performance

Keep the backend bound to loopback. CORS and Origin checks restrict browsers but are not authentication. A public deployment additionally needs authentication, TLS, explicit consent for remote processing, reverse-proxy rate/size limits and monitoring. Multiple workers each have their own model/client budget; use one worker initially.

Smooth preview is independent of actual tracking FPS. Three candidates and optional segmentation cost more than the earlier single-person model configuration. Start at 15 requested FPS and reduce to 5–10 on slower CPUs. Hidden tabs pause frame transmission; camera playback may continue until stopped. Memory/CPU/steady-state FPS on physical mirror hardware must be measured, not inferred from unit tests. Head/body overlays are estimates and can lag motion.

Physical hardware checks remain in `docs/validation.md`; later phase additions are described below.


## Phase 6 comparison and assistant

The canonical clothing/overlay Zustand state remains the source of live appearance. Explicit capture creates paired original/customized canvases from one frozen source and immutable configuration metadata. Session looks and comparison selections live in one gallery store, with optional consent-gated IndexedDB image persistence. The live comparison renderer shares one camera, tracking result, frame timestamp and texture cache across two independently configured overlay engines. It does not create another model or WebSocket.

The assistant pipeline separates speech providers, shared multilingual intent rules, context resolution, structured validation, the allowlisted command executor and conversational response/speech generation. A microphone lease prevents overlapping recognition/diagnostics. Generation IDs and AbortController suppress stale assistant results. Optional backend Whisper/TTS/Ollama/external providers are lazy and independent of tracking. LLM prose cannot execute actions. Configuration-only outfit/comparison services and consent-gated assistant settings/history use migration 0004; media stays browser-local. See [Phase 6 report](phase6.md) for API contracts, limits and validation evidence.
