# v1 protocol

REST: `GET /api/v1/health`, `GET /api/v1/system/status`, `GET /api/v1/settings`, `PUT /api/v1/settings`. OpenAPI and all Pydantic schemas are exposed at `/openapi.json` and `/docs`. Settings: `{show_face: boolean, show_pose: boolean, tracking_fps: integer 1..30}`. Other requested endpoints belong to later phases and return 404 until implemented.

WebSocket: `/ws/tracking`. Browser Origin is required and must match configured allowed origins exactly. Client sends JSON:

```json
{"type":"frame","frame_id":1,"timestamp":1234.5,"image":"BASE64_JPEG_WITHOUT_DATA_URL_PREFIX"}
```

`frame_id` strictly increases per connection; `timestamp` is finite nonnegative monotonic browser milliseconds, not Unix time. Image maximum is 300,000 decoded bytes, 400,000 base64 characters, 640px per dimension and 307,200 pixels. Client waits for each result, with no more than one pending request. Non-cooperating fast clients have older queued frames replaced, so responses are not guaranteed for every frame ID. Bad envelope closes with 1008, oversized messages with 1009. Origin rejection or capacity rejection may surface as an HTTP handshake failure in browsers.

Server returns `TrackingResult` JSON defined by `backend/app/schemas/tracking.py` and `frontend/src/types/tracking.ts`. Coordinates are unmirrored image-normalized x/y; z follows MediaPipe task-specific depth conventions and is not a calibrated distance. Coordinates can be outside the image. Face/pose arrays are empty when no detection exists. Face visibility and confidence are null (not supplied by model). Pose visibility is per-landmark; pose_confidence is the average of visibility values. `head_orientation` contains approximate pitch/yaw/roll in degrees from the face transformation matrix, or null. It is not gaze.

`models.face` and `models.pose` each contain `{state: "idle" | "ready" | "unavailable", detail: string | null}`. Frame processing errors return `{type:"error",frame_id:number,detail:string}`. No pixels are returned. Results echo capture timestamps and IDs. Model unavailability is a valid tracking result with empty affected landmarks, never synthesized tracking data.

Generate the JSON Schema using `backend/scripts/export_contracts.py` after changing Pydantic models. Update frontend interfaces and protocol tests together. Wire version changes should be additive or use a new versioned endpoint.
