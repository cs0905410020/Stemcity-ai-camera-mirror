# Release decision

**NOT PRODUCTION READY** for the requested complete Phase 1–9, shared smart-mirror deployment. The local development mirror remains usable and final exercised software suites pass.

Release gates:

1. Complete controlled physical camera/overlay/gaze/microphone/recording/display validation; confirm accuracy and resource cleanup on target hardware.
2. Close the 85% critical-logic coverage gap, including error branches and real-provider fixtures.
3. Implement/validate Phase 9 requirements; implement shared-user session reset and isolation before using one kiosk for multiple patrons. Current loopback APIs are single-user and unauthenticated.
4. Provision an explicitly consented compatible generative model/provider; validate real image quality, cancellation/retention, commercial licensing and GPU performance. No generated-model acceptance result exists here.
5. Pin a supported Node/Python/toolchain and reproducible production dependencies; validate Python 3.12+, Linux/deployment environment, trusted proxy/HTTPS policy and database backup/recovery.
6. Complete actual 2/8/24-hour physical browser/audio kiosk soak, full accessibility and approved visual regression checks. A blank-frame backend soak covers only its stated scope.

No schema migration was added. Start frontend with `npm run dev` (127.0.0.1:4091). From backend run `.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1`. Do not start duplicate servers on those ports. Run migrations/seeders as documented in README for normal local development; QA scripts automatically use their own temporary databases.
