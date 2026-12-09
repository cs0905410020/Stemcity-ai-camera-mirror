# Hardware validation

No new physical human webcam or microphone acceptance was completed in this QA run. A controlled check was requested; no completion was received. Previous chats' observations are historical and were not counted as current passes. Chromium uses a simulated video device; its successful stream/permission tests are software evidence only. No new raw physical camera/audio samples were saved.

Current hardware/provider probe: 18 physical / 36 logical CPU cores, ~31.8 GiB RAM, Quadro P600 2 GiB VRAM. Isolated AI runtime absent; local generative model disabled, remote evaluation server not deployed, and external provider unconfigured. GPU/available RAM are not sufficient evidence to enable the selected model. See raw/hardware-current.json and raw/providers-current.json. Ollama's advertised capability does not confirm an installed/running model.

Manual release checklist (all remain open):

- Allow camera, keep face/shoulders/hips visible, verify native face/body alignment while moving/turning; exercise all simultaneous overlay slots and base/outer layers.
- Change camera, unplug/replug, stop/restart; verify OS camera light and browser tracks stop.
- Calibrate estimated gaze with deliberate directions/blinks/occlusion; compare only against controlled observations, not personality or confidence judgments.
- Explicitly allow microphone, verify push-to-talk, local levels, spoken English/Hindi/Hinglish, mute, interruption, device change, silence/noise and optional recording/playback/delete; verify OS microphone indicator stops.
- Inspect captures, downloaded comparisons and reports; ensure no unexpected upload/storage and clear session data between users.
- Validate portrait touch targets/keyboard and landscape on the actual 36-inch mirror, then run 2/8/24-hour physical rendering/audio stability tests.

Software scripts do not substitute for these checks.
