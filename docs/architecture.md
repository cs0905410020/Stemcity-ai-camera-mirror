# Architecture and implementation scope

Phases 1–3 are implemented. Wardrobe, grooming, accessories, comparison, voice and presentation practice are marked as future functionality in the interface. There are no fake catalogue or analysis endpoints. No personality, emotion, confidence, attractiveness, or actual eye-contact claims are made.

## Data flow

1. A user action requests browser camera permission (video only). The browser owns a 1280 × 720 preferred stream and displays it with `object-fit: contain` and a horizontal CSS mirror.
2. A separate canvas captures an **unmirrored** JPEG, constrained to 640 × 480 and at most 640px per side. Capture targets 15 FPS, configurable from 5–30 in the UI. A single outstanding frame and `WebSocket.bufferedAmount` enforce client backpressure. Inference does not block video playback.
3. `/ws/tracking` validates the Origin and envelope. Each connection has a bounded one-frame queue. An incoming frame replaces a queued stale frame. The server limits concurrent clients; inference runs on one dedicated executor thread per connection. Uvicorn also limits WebSocket message size.
4. CPU MediaPipe Tasks face and pose models initialize lazily on the inference thread. Each connection owns model state and monotonically increasing timestamps. Independent services make partial availability possible. No frame is saved, logged, or forwarded to a cloud service.
5. Results contain frame ID, capture timestamp, processing time, normalized coordinates, per-landmark pose visibility, model status and optional face transformation Euler angles. Face detection confidence is **null** because Tasks does not expose it. Pose confidence is explicitly the mean landmark visibility, not detection probability. Head orientation is a geometric estimate, not gaze.
6. The overlay projects normalized coordinates into the exact same letterboxed rectangle as the video and mirrors x once. No stretching or `cover` crop is applied. Metadata aligns to the captured frame; the continuing live preview can move ahead during inference. Stale overlays clear after 1.5 seconds; a stalled request closes after 15 seconds. Reconnect uses exponential backoff up to 15 seconds.
7. Camera stop/unmount stops all browser tracks, closes the socket, clears timers and landmarks. A pending permission result is discarded after stop/unmount. Backend cancellation waits for in-flight inference before closing models on the worker thread.

## Service boundaries

`FaceTrackingService`, `BodyTrackingService`, and `TrackingService` are synchronous inference units independent of FastAPI. WebSocket transport creates services through an injectable `app.state.tracking_factory`. The route and tests use the same validation/decoding pipeline. REST settings use a repository and injected SQLAlchemy session. Heavy model imports and initialization occur only when frames arrive.

The future `VirtualTryOnService`, `HairstyleService`, `AccessoryService`, `VoiceAssistantService`, and `PresentationFeedbackService` should consume the shared contracts rather than couple to capture or transport. Later phases should add implementation and tests before exposing controls as available. Garment warping, segmentation/occlusion and realistic rendering require additional models; none is implied by the current build.

## Persistence

Alembic revision `0001` defines the eight requested tables with portable SQLAlchemy types. Only mirror preferences are currently written. SQLite is the default; a PostgreSQL URL and driver can replace it without changing repositories. Database migrations are explicit, not automatically run at application startup. No biometric records or raw-frame columns exist.

## Operational constraints

This is a runnable local MVP foundation, not a certified public multi-user deployment. Keep FastAPI bound to loopback. CORS and WebSocket Origin checks restrict browser origins but are not user authentication. Before exposing on a LAN or Internet, add authentication, TLS, explicit consent for any remote frame processing, reverse-proxy limits, request rate controls, and deployment monitoring. Multiple Uvicorn workers each have their own client limit. Use one worker initially to bound model memory.

The frame protocol has a 300 KB decoded payload limit, a 400 KB encoded field limit, strict nonnegative finite timestamps, JPEG-only decoding and pre-decode dimension checks. The documented Uvicorn command adds a 450 KB transport message limit and queue limit of one. Never log frame payloads. Model inference initialization is not performed at server startup. The status route reports files installed, not that native inference has been verified.

Performance goals are hardware-dependent, not measured guarantees. Start at 15 FPS, reduce to 5–10 on slower CPUs, and keep the live video independent. Currently video can continue while the tab is hidden, but frame transmission pauses. Optional task failure preserves the camera preview and reports unavailable status. Reconnect after installing or replacing models.

## Next increments

Phase 4: catalogue endpoints, transparent garments, shoulder/hip alignment and user-initiated screenshots. Phase 5: grooming/eyewear. Phase 6: explicit snapshot storage/deletion and opt-in microphone permission. Phase 7: carefully labelled estimated camera-facing attention and session feedback. Phase 8: hardware profiling, soak tests and kiosk deployment hardening.
