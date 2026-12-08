# Validation on this workstation

- Windows, Node 22.12, Next.js 16.5.1, React 19, Python 3.11.8, MediaPipe 0.10.35. Python 3.12 is the recommended installation target; it has not been executed on this machine.
- Frontend strict TypeScript check and optimized Next.js production build passed.
- Four frontend tests passed: normalized mirror projection, portrait and horizontal letterboxing, and accessible switch interaction.
- Seven backend tests passed, including actual MediaPipe CPU face/pose task initialization and inference on a blank frame. Blank input correctly returns no landmarks. Test transport uses the real WebSocket pipeline with missing models for explicit unavailable status.
- A real network WebSocket smoke check against the running Uvicorn server returned both models `ready` and empty landmark arrays for a blank 640 × 360 JPEG. First-frame processing including lazy initialization took about 1.7 seconds; this is not a steady-state FPS measurement.
- SQLite Alembic upgrade to revision 0001 succeeded; dependency consistency (`pip check`) passed.
- npm audit reported zero advisories after upgrading the test runner.
- The actual localhost page was opened and visually inspected. Starting the camera in the test browser produced `NotFoundError`; the application displayed its actionable no-camera message and restored its start buttons.
- The interface was visually checked at a 1080 × 1920 browser viewport. The settings panel successfully saved preferences through the running backend and displayed confirmation.
- No usable webcam is exposed to the test browser, so positive human face/body detection, perceived live overlay alignment, physical portrait display behavior and sustained 15–30 FPS have **not** been verified. No synthetic landmarks or fake webcam were used to claim those checks.

The sandbox blocks Windows asyncio loopback socketpair initialization. Backend tests pass when run with local socket access outside that restriction. A normal local terminal should not have that restriction. Starlette emits a deprecation warning for the httpx TestClient adapter; this does not fail the tests.

## Hardware acceptance checklist

1. Run the backend and frontend; open localhost in Chrome or Edge with a webcam attached.
2. Deny camera permission and confirm the error; allow it in site settings and retry.
3. Confirm video is live and horizontally mirrored. Check that left/right face and shoulder landmarks follow the same image positions; move to the edges to verify letterboxing alignment.
4. Step back for the 33-point pose, move out of frame, and verify landmarks disappear instead of persisting.
5. Stop/start FastAPI to verify reconnect while video continues. Stop camera and confirm the browser's device-use indicator clears.
6. Check both overlay switches, save preferences, reload and confirm persistence.
7. Use fullscreen at 1080 × 1920 and test touch targets. Lower tracking FPS if CPU use is high. Measure sustained latency/FPS with one browser tab before kiosk use.
