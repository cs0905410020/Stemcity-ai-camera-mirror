# v1 protocol

## Phase 8 additions

Generated `AISettings`, `GenerateRequest`, `GarmentUpload`, `PreprocessRequest` and `JobView` schemas cover private still-image jobs, temporary garments and image consent. `X-Mirror-Session` is required for job/upload/settings/result routes. Tokens/internal paths are omitted from responses. Progress stays null without provider measurements. The shared `ai_tryon` registry allowlists generate/regenerate/cancel/download/original/live/enhanced/compare with multilingual aliases.

Look configuration adds optional `base_clothing` for compatible base/outer garments. Browser snapshots may carry `generation` metadata for AI mode/model/provider/time and restorable status. Images remain temporary unless explicitly saved through the existing consented gallery. No photorealistic video protocol is exposed. See [Phase 8 API and restrictions](../../docs/phase8.md).

REST: `GET /api/v1/health`, `GET /api/v1/system/status`, `GET /api/v1/settings`, `PUT /api/v1/settings`. OpenAPI and all Pydantic schemas are exposed at `/openapi.json` and `/docs`. Settings: `{show_face: boolean, show_pose: boolean, tracking_fps: integer 1..30}`. Other requested endpoints belong to later phases and return 404 until implemented.

WebSocket: `/ws/tracking`. Browser Origin is required and must match configured allowed origins exactly. Client sends JSON:

```json
{"type":"frame","frame_id":1,"timestamp":1234.5,"image":"BASE64_JPEG_WITHOUT_DATA_URL_PREFIX"}
```

`frame_id` strictly increases per connection; `timestamp` is finite nonnegative monotonic browser milliseconds, not Unix time. Image maximum is 300,000 decoded bytes, 400,000 base64 characters, 640px per dimension and 307,200 pixels. Client waits for each result, with no more than one pending request. Non-cooperating fast clients have older queued frames replaced, so responses are not guaranteed for every frame ID. Bad envelope closes with 1008, oversized messages with 1009. Origin rejection or capacity rejection may surface as an HTTP handshake failure in browsers.

Server returns `TrackingResult` JSON defined by `backend/app/schemas/tracking.py` and `frontend/src/types/tracking.ts`. Coordinates are unmirrored image-normalized x/y; z follows MediaPipe task-specific depth conventions and is not a calibrated distance. Coordinates can be outside the image. Face/pose arrays are empty when no detection exists. Face visibility and confidence are null (not supplied by model). Pose visibility is per-landmark; pose_confidence is the average of visibility values. `head_orientation` contains approximate pitch/yaw/roll in degrees from the face transformation matrix, or null. It is not gaze.

`models.face` and `models.pose` each contain `{state: "idle" | "ready" | "unavailable", detail: string | null}`. Frame processing errors return `{type:"error",frame_id:number,detail:string}`. No camera pixels are returned. An optional derived binary segmentation mask is described below. Results echo capture timestamps and IDs. Model unavailability is a valid tracking result with empty affected landmarks, never synthesized tracking data.

## Phase 4 additions

- `GET /api/v1/clothing?category=shirt&active=true`: database catalogue with category/active filtering; category is optional. `GET /clothing/categories` returns the four supported categories. `GET /clothing/{id}` returns an active item or structured `garment_not_found` detail with HTTP 404. Categories is registered before the item route.
- `ClothingResponse` contains ID/name/category, source/thumbnail/mask paths, available colors/patterns, normalized anchor points, default scale, width/height adjustments, offsets and active state. See its shared JSON Schema.
- `POST /api/v1/tryon/configure`: `{clothing_id, color, pattern, width, height, offset:{x,y}}`; width/height range .7–1.4, offsets -.5–.5, finite values only. Unknown fields or unsupported variants are rejected. Returns `{item,configuration,rendering:"landmark-2d"}`. No camera image is accepted or rendered here.
- Frame input optionally includes `segmentation: boolean` (default false). Result adds `person_count` (candidate detections, capped by model configuration), `primary_id` (ephemeral generation, not identity), and `segmentation` (null or `{image:base64_png,width,height}`). The mask is thresholded primary-person foreground, not body-part classification.
- Coordinates stay unmirrored. Metadata/masks carry the same frame ID/timestamp. Smoothing and rendering are frontend concerns. Segmentation uses the same stream and pipeline.

Generate the JSON Schema using `backend/scripts/export_contracts.py` after changing Pydantic models. Update frontend interfaces and protocol tests together. Wire version changes should be additive or use a new versioned endpoint.

## Phase 5 additions

Catalogue list/detail routes: `/api/v1/hairstyles`, `/grooming`, `/eyewear`, `/accessories`. Each supports `category`, `subcategory`, `active` and literal `search` filters. `AssetResponse` contains validated local asset paths, shared anchor/transform/rendering configs, colors, variants, status, order and timestamps. Responses remain database driven.

`POST /api/v1/tryon/configure` retains the clothing request/response and additionally accepts `OverlayConfiguration`: `{kind,item_id,color,lens_color,lens_opacity,width,height,offset,rotation,visible}`. Kinds are hairstyles/grooming/eyewear/accessories; color fields are six-digit hex, width/height .5–1.8, offsets ±.5, rotation ±45 degrees, opacity 0–1. Unknown fields are rejected. It returns the validated item/configuration and `rendering:"landmark-2d"`. No camera image is accepted.

Tracking adds optional `face_geometry`, derived only from the existing task result, with named normalized source anchors and geometry in the reduced frame's pixels. It is not persisted. Ears are not invented from the face mesh; frontend ear accessories use high-visibility pose ear landmarks. All features consume the same face/pose arrays and camera frames.

`GET /api/v1/system/metrics` returns measured backend CPU/RSS and system CPU/memory with timestamps. First CPU intervals may be null. It contains no video or landmarks. Metrics polling is optional through diagnostics/validation.

Shared JSON Schemas include `AssetResponse.schema.json` and `OverlayConfiguration.schema.json`. The local-only `LookSnapshot` TypeScript structure holds a user-initiated PNG Blob, dimensions/time and copied configurations, not tracking metadata. Phase 6 adds configuration-only outfit/comparison endpoints; camera images remain browser-local by default.

## Phase 7 additions

`Frame` accepts optional `coaching` and `hands` flags, both false by default. `TrackingResult` adds optional typed `coaching` (gaze/posture/gestures/head geometry and unavailable reasons) and `hands` arrays. Coordinates remain unmirrored normalized source coordinates. The existing connection, frame IDs, timestamps, throttling and one face/pose worker are reused. Hands are a separate optional lazy model. No raw landmark history is stored.

Generated schemas include `PracticeSettings`, `SessionEnd`, `InterviewStart`, `InterviewAnswer`, `Goal` and the extended `MirrorAction`. Session end accepts bounded aggregate metrics, gaze-duration distribution and at most 120 aggregate trend points; unknown metrics/fields, nonfinite values and excess coverage are rejected. Raw transcript storage is separately consented. `/api/v1/presentation` lifecycle/report/history/interview/plan APIs are described in [Phase 7](../../docs/phase7.md).

The shared command/intent registries add allowlisted practice/interview/teleprompter operations and English, Hindi and Hinglish translations. Optional LLM-generated question JSON is validated and cannot execute actions. External text processing requires explicit consent; the default is local-only.
