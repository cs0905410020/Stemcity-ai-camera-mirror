# Phase 5 — grooming, eyewear, accessories and webcam validation

Phase 5 extends the existing mirror, camera hook, tracking WebSocket, MediaPipe face/pose models, clothing catalogue and Canvas engine. Phase 6 comparison/voice is not implemented. The typed in-memory snapshot structure is preparation only.

## Physical webcam result

The automated browser on this workstation exposes **zero cameras**. Starting the actual camera request returned **No camera found**. Positive human tracking, clothing/facial alignment, movement, lighting, physical camera switching and live appearance captures therefore remain **blocked by hardware access**, not passed.

Settings → **Physical webcam validation** opens a nonmodal interactive screen while the mirror remains visible. It includes camera start/stop, camera selection/refresh, fullscreen, live measurements and sixteen manual checks. Every check starts **Not run**. A tester explicitly marks Pass, Fail or Blocked and writes observed notes. No check is automatically passed on the basis of model availability or a synthetic test.

Record current measurements captures the displayed metrics, retaining null for unavailable measurements. Save report locally uses only this browser's localStorage; Load restores it; Export JSON downloads it; Clear removes the local report. No images, landmarks or inferred identities are included. Notes are user-entered, so avoid sensitive personal details. Closing without saving discards the report. The test-browser workflow was exercised by recording live tracking as Blocked with the observed no-camera reason and saving one measurement sample; this is separate from a user's Chrome/Edge browser storage.

Use the screen in Chrome/Edge with an actual connected webcam, follow each check and record results. Test multiple cameras only when physically present. Check good/dim/uneven lighting, head turns/tilts, near/far motion, occlusion, loss/reacquisition, multiple people, fullscreen, portrait/landscape, capture and device indicators after stopping. A ten-minute multi-overlay session is still required for kiosk acceptance.

## Measured performance

The actual native CPU inference benchmark is saved in [phase5-benchmark.json](phase5-benchmark.json). It processed 20 **blank 640 × 360 JPEG test frames**, using the same service and real downloaded MediaPipe tasks. It is not a webcam or human-detection benchmark.

| Measurement | Observed |
|---|---:|
| First inference, including lazy initialization | 1218.6 ms |
| Warm inference median | 35.5 ms |
| Warm inference p95 (19 warm frames) | 38.9 ms |
| Isolated benchmark process RSS | 209.2 MB |
| Isolated benchmark average CPU, one core = 100% | 111.6% |
| Camera FPS / live-person tracking FPS | Unavailable |
| Actual multi-overlay draw latency on a live feed | Unavailable |

Run again from `backend` with `python scripts/benchmark_tracking.py --frames 20 --output ../docs/phase5-benchmark.json` using the venv interpreter. CPU can exceed 100% because native inference uses multiple threads. This measurement excludes browser rendering, network time and tracking a detected person.

Developer diagnostics are **off by default**, controlled through Settings. When enabled, they show actual decoded camera FPS using video-frame callbacks (or playback counters), tracking response FPS, inference time, round-trip time, overlay draw CPU time/FPS, backend CPU/RSS, system CPU/RAM and browser heap where exposed. Unsupported data is labelled Unavailable. Overlay draw time measures CPU submission, not physical camera-to-display latency. Browser CPU and full GPU timings need browser/OS profiling; do not infer them from backend CPU.

## Supported original sample catalogue

All 47 samples are original self-contained transparent SVG illustrations, dedicated under CC0 in `backend/assets/LICENSE.txt`. They are development previews, not photographs or realistic AI replacement.

| Catalogue | Included styles |
|---|---|
| Hair — Men (manual browsing category) | Short hair, Side part, Quiff, Pompadour, Curly hair, Buzz cut, Medium-length hair, Long hair |
| Hair — Women (manual browsing category) | Straight hair, Wavy hair, Curly hair, Bob cut, Pixie cut, Shoulder-length hair, Long hair, Ponytail, Bun |
| Beard | Light stubble, Heavy stubble, Short beard, Full beard, French beard, Goatee, Corporate beard, Chin strap |
| Moustache | Classic, Chevron, Pencil, Handlebar, Thick moustache |
| Eyewear | Rectangular, Round, Square, Aviator, Wayfarer, Cat-eye, Rimless, Half-rim, Sports eyewear, Sunglasses |
| Accessories | Earrings, Necklaces, Caps, Hats, Hairbands, Ties, Bow ties |

All hair categories are browsable by everyone; no gender or other personal attribute is inferred. Hair/grooming colors include Black, Dark brown, Light brown, Blonde, Grey, Burgundy, Auburn and arbitrary custom hex colors. Eyewear has independent frame/lens color and lens opacity. Masks and luminance multiplication preserve source texture/highlights. Dedicated variants are listed as metadata; the current renderer uses tintable source art, not automatic selection of photorealistic variant models.

**Clean shave is unavailable.** Existing hair/beards are never covered with skin-colored graphics or removed. Applying a hairstyle overlays art on the original feed; original hair can remain visible. Full 3D eyewear, realistic hair replacement, exact hair segmentation, garment depth, and ear landmark tracking from the face mesh are unsupported.

## Use and independent selections

Grooming has Hairstyle, Beard, Moustache and Hair color tabs. Eyewear has Eyeglasses, Sunglasses and Accessories tabs. The right panel includes search/category filtering, compact thumbnails, previous/next, color controls, size/position/rotation, visibility, reset and removal.

Clothing, hair, beard, moustache, eyewear, earrings, necklace, headwear, hairband, tie and bow tie have independent slots. Caps and hats share headwear; one selection occupies that slot. Earrings render as a pair from reliable **pose** ear anchors. The selected-items toolbar removes each slot separately; Clear All removes clothing and every Phase 5 slot. The clothing pipeline remains unchanged in purpose and reuses the same stream.

Capture image composes the currently visible look through the same engine. It includes camera/clothing/hair/grooming/eyewear/accessories and enabled supported occlusion, excluding landmarks, guidance, diagnostics and UI. Selected visible items must be loaded with fresh valid required anchors; otherwise capture explains what is unavailable. Hidden items do not block capture. Contain captures the native camera frame; Cover captures the centered visible crop. PNG preview, retake, local download and delete remain memory-only until explicitly downloaded.

`LookSnapshot` stores an in-memory Blob, ID/time, dimensions and copied clothing/overlay configurations. It contains no tracking points. There is no Phase 6 gallery, comparison, upload or background persistence.

## Anchors, perspective and layers

`FacialAnchorEngine` derives forehead, eye centers, brows, nose bridge/tip, temples, cheeks, mouth/lips, jaw and chin from the existing face mesh. Face width/height, eye distance and roll are calculated in native camera pixels. Estimated yaw/pitch come from the existing face transform matrix. No second face model is initialized. The face task exposes no per-landmark visibility score; conservative required-point bounds, geometric checks and yaw/pitch gates are used instead of invented confidence.

Hair anchors to the forehead/face frame; beard to lips/chin; moustache to upper lip; eyewear to eye centers and nose bridge. Earrings require high-visibility pose ears. Necklaces/ties/bow ties require shoulders and can remain available when the face is lost. Adaptive landmark smoothing reduces filtering time during faster movement, followed by transform interpolation. Missing required points invalidate only affected layers; primary changes, long gaps and large spatial jumps reset interpolation.

Perspective eyewear uses an actual projective square-to-quad homography, rasterized by a subdivided triangle mesh in Canvas. Quad asymmetry is estimated from yaw. It remains a coarse 2D approximation with conservative angle limits, not a measured 3D glasses fit or exact depth reconstruction. This interface can later be backed by a 3D/WebGL renderer.

Default order: background hair 5 → clothing 20 → necklace 30 → tie/bow tie 32 → beard 40 → moustache 45 → eyewear 50 → earrings 60 → foreground hair 75 → head accessories 80 → supported occlusion 90 → optional diagnostic landmarks and guidance/UI. Asset metadata can change overlay/background ordering. Clothing and final occlusion order are engine constants. Capture uses the same ordering.

Background hair can be cut out by the primary-person mask when optional segmentation is enabled and fresh; otherwise supplied art uses transparent face openings. The existing experimental forearm restoration remains available. Person segmentation is not exact hair/finger/arm segmentation, and fast motion can produce errors. Disable it if distracting.

Video, clothing, facial overlays, landmarks and capture share the camera's original dimensions and one mirror transform. Contain letterboxes; Cover center-crops with identical scaling for all layers. Canvas backing dimensions respect device pixel ratio, capped at 2 for overlay rendering. Portrait/landscape/fullscreen do not stretch source proportions.

## Asset metadata and authoring

Revision `0003` extends **existing** `hairstyles` and `accessories`; adds `grooming_items`, `eyewear`, `asset_variants`; preserves existing IDs/names/paths. Legacy unconfigured hairstyle/accessory rows are retained inactive until their metadata is authored. Dates are nullable for portable SQLite migration compatibility, and ORM-created/seeded items receive UTC dates.

Each item has name/category/subcategory, source/thumbnail/foreground/background/color-mask paths, colors, anchor/transform/render configs, active state, sort order and dates. Example configuration:

```json
{
  "anchor_config": {
    "target": "eyewear",
    "origin": {"x": 0, "y": 0},
    "extent": {"x": 1, "y": 1},
    "minimum_confidence": 0.6
  },
  "transform_config": {
    "width": 1, "height": 1,
    "offset": {"x": 0, "y": 0},
    "rotation": 0, "perspective": true
  },
  "rendering_config": {
    "slot": "eyewear", "order": 50, "background_order": 5,
    "occlusion": "none", "lens_path": "/assets/face/my-lenses.svg",
    "max_yaw": 55, "max_pitch": 45
  }
}
```

Source origin/extent is a positive-area normalized rectangle in unmirrored art. Target profiles are reusable geometry rules, with no per-item position branches in rendering. Width/height multiply target dimensions; offsets are fractions of those dimensions, with positive x moving right in the mirror and positive y downward. Rotation is an additional source-space angle. Minimum confidence applies to pose visibility; no face confidence is invented. Source masks are grayscale luminance converted to alpha; optional background images are separate transparent layers. A lens image contains lens fill only so opacity does not fade the frame.

Prepare passive self-contained transparent PNG/WebP/SVG assets, no larger than **2 MB** and **2048px** per side for raster media. Do not reference external images, scripts, events, foreignObject, remote fonts or embedded active content. URLs must be local `/assets/...` paths with supported suffixes; traversal/query/remote paths are rejected. Asset serving adds nosniff and restrictive CSP. There is no public upload/catalogue-write endpoint. Use a local maintenance script, validate with `AssetResponse` and follow the seeder's metadata structure before activating custom rows. See `docs/assets.md` for the existing clothing workflow.

## Setup, services and APIs

From `backend`, use your venv Python:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe scripts/create_sample_clothing.py
.\.venv\Scripts\python.exe scripts/seed_face_assets.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1
```

Seeders are idempotent and do not overwrite existing database entries. Stop an older backend on port 8000 before starting another. Frontend remains `npm run dev` on **4091**; `npm run build` / `npm start` also uses 4091.

New catalogue list/detail APIs: `/api/v1/hairstyles`, `/grooming`, `/eyewear`, `/accessories`, each with optional `category`, `subcategory`, `active` and `search` filters. Responses include validated metadata and variants. `POST /api/v1/tryon/configure` accepts the existing clothing configuration **or** `{kind,item_id,color,lens_color,lens_opacity,width,height,offset,rotation,visible}` for one overlay. Unknown fields, bad colors, invalid bounds and inactive/missing IDs are rejected. The same `/ws/tracking` supplies every feature; no additional frames are sent per overlay. `/api/v1/system/metrics` provides measured process/system values without camera data.

Backend services share `AssetCatalogueService`; hairstyle/grooming/eyewear/accessory service facades reuse it. `FaceGeometryService` derives metadata from existing task results. The shared rendering manager uses one image/texture cache; named category renderer facades reuse that manager. Recoloring/preloading happens on selection changes, not every tracking frame. Rendering uses requestAnimationFrame; camera playback is independent of inference. Frame/model/camera/image/mask/URL/metrics cleanup is explicit.

CPU is the default. `MIRROR_MODEL_DELEGATE=GPU` optionally requests a MediaPipe delegate where the installed platform supports it, falling back to CPU if initialization fails. Native GPU execution has not been hardware-tested here. No paid/cloud AI is introduced.

## Validation and remaining work

Executed successfully: **44 frontend tests**, **22 backend tests**, TypeScript strict checks, ESLint, production build, Alembic schema consistency and pip dependency consistency. Tests cover prior clothing/camera/WebSocket behavior plus face anchors, adaptive smoothing, hairstyle/grooming/eyewear/accessory transforms, projective mapping, independent layers, loss hiding, color/lens composition, combined capture/cropping, report workflow, catalogue inputs, safe static assets and migration preservation. Canvas rendering tests use controlled test doubles and synthetic points; they do not establish visual quality on a real person.

Actual UI checks covered all four catalogues, simultaneous hair/beard/moustache/eyewear/necklace selection, the selected-items toolbar, validation entry/record/save and the actionable no-camera state. No console errors were observed in the checked page. At 1080 × 1920 the toolbar bottom was measured at 1908px, inside the viewport; mobile had no horizontal overflow. The embedded browser's fullscreen behavior still requires verification in a normal browser/physical display.

Remaining issues: real webcam and visual alignment validation; actual lighting/motion/partial visibility/primary-person crossing tests; live composite capture appearance; physical multi-camera switching; ten-minute CPU/memory/render-latency profiling; native GPU validation; more realistic/art-directed assets and exact occlusion. The 2D system can misalign on large turns and cannot remove existing hair. These limitations do not block the software's camera-free tests, but they block hardware sign-off.

Phase 5 software and available automated validation are complete. The snapshot structure is ready for later Phase 6 work, which should start only after reviewing the physical acceptance results. **Phase 6 has not been started.**

## Main files created and modified

| Area | Principal files |
|---|---|
| Backend catalogue/schema | `app/models/entities.py`, `app/schemas/assets.py`, `app/services/assets/catalogue.py`, `app/api/routes/assets.py`, `app/api/routes/clothing.py` |
| Inference/metrics/security | `app/services/face_tracking/geometry.py`, existing tracking/face/body services, `app/services/metrics.py`, `app/core/assets.py`, config/system routes/main |
| Database/assets/tooling | `migrations/versions/0003_face_assets.py`, `scripts/seed_face_assets.py`, `scripts/benchmark_tracking.py`, `scripts/export_contracts.py`, original SVGs under `assets/face`, requirements and lock |
| Geometry/rendering | `utils/face-anchors.ts`, `utils/overlay-transform.ts`, `utils/perspective.ts`, adaptive `utils/smoothing.ts`, `services/rendering/face-overlay-renderer.ts`, existing garment/shared overlay renderers |
| State/hooks/UI | `stores/overlays.ts`, asset types, catalogue/customization components under `components/grooming`, selected-items toolbar, diagnostics and webcam validation components, supporting hooks, mirror/settings/navigation/stage changes |
| Capture/contracts/docs | `types/snapshot.ts`, extended `use-mirror-capture.ts`, shared schemas/contracts, Phase 5 styles, tests, README and architecture/asset/validation documentation |

Dependency/SDK references: [MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Python), [psutil documentation](https://psutil.io/). These describe the underlying tools, not physical validation of this application.
