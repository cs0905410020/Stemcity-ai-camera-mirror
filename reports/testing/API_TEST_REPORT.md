# API and database validation

The runtime probe passed 18 read endpoints, all 77 seeded media paths as one asset case, and untrusted-Host rejection. Pytest independently tests CRUD, schema/variant errors, consent, missing providers, size/origin/rate limits, private AI tokens, expiry and service failure recovery. This does not assert every parameter combination on every operation was exercised.

Tracking: real native smoke and timed WS run; unit/integration cases cover bad origin/Host/envelope/JPEG, replay IDs, missing models and resource cleanup. Assistant communication remains separate from tracking. Provider doubles test orchestration only.

Database: in-memory SQLite and temporary migration files only; upgrade 0001 through 0006 preserves original data and ends with 18 tables including Alembic. Both seeders are idempotent. Commit failure/retry is tested. No schema change or new migration was needed for QA fixes. PostgreSQL server behavior and multi-user authorization were not validated.

Inventory: 74 HTTP operations, plus `/ws/tracking`. Transcribe/synthesize are unavailable when their optional provider is disabled (intentional HTTP 404).

| Method | Operation |
|---|---|
| GET | `/api/v1/system/metrics` |
| GET | `/api/v1/health` |
| GET | `/api/v1/system/status` |
| GET | `/api/v1/settings` |
| PUT | `/api/v1/settings` |
| GET | `/api/v1/clothing/categories` |
| GET | `/api/v1/clothing` |
| GET | `/api/v1/clothing/{item_id}` |
| POST | `/api/v1/tryon/configure` |
| GET | `/api/v1/hairstyles` |
| GET | `/api/v1/hairstyles/{item_id}` |
| GET | `/api/v1/grooming` |
| GET | `/api/v1/grooming/{item_id}` |
| GET | `/api/v1/eyewear` |
| GET | `/api/v1/eyewear/{item_id}` |
| GET | `/api/v1/accessories` |
| GET | `/api/v1/accessories/{item_id}` |
| GET | `/api/v1/outfits` |
| POST | `/api/v1/outfits` |
| GET | `/api/v1/outfits/{item_id}` |
| PATCH | `/api/v1/outfits/{item_id}` |
| DELETE | `/api/v1/outfits/{item_id}` |
| GET | `/api/v1/comparisons` |
| POST | `/api/v1/comparisons` |
| GET | `/api/v1/comparisons/{item_id}` |
| DELETE | `/api/v1/comparisons/{item_id}` |
| GET | `/api/v1/assistant/providers` |
| GET | `/api/v1/assistant/settings` |
| PUT | `/api/v1/assistant/settings` |
| POST | `/api/v1/assistant/command` |
| POST | `/api/v1/assistant/recommend` |
| POST | `/api/v1/assistant/chat` |
| DELETE | `/api/v1/assistant/sessions/{session_id}` |
| POST | `/api/v1/presentation/session/start` |
| POST | `/api/v1/presentation/session/{key}/pause` |
| POST | `/api/v1/presentation/session/{key}/resume` |
| POST | `/api/v1/presentation/session/{key}/end` |
| GET | `/api/v1/presentation/sessions` |
| GET | `/api/v1/presentation/session/{key}/report` |
| GET | `/api/v1/presentation/session/{key}` |
| DELETE | `/api/v1/presentation/session/{key}` |
| GET | `/api/v1/presentation/history` |
| GET | `/api/v1/presentation/trends` |
| GET | `/api/v1/presentation/settings` |
| PUT | `/api/v1/presentation/settings` |
| GET | `/api/v1/presentation/goals` |
| PUT | `/api/v1/presentation/goals` |
| POST | `/api/v1/presentation/interview/start` |
| POST | `/api/v1/presentation/interview/answer` |
| POST | `/api/v1/presentation/interview/next-question` |
| POST | `/api/v1/presentation/interview/end` |
| POST | `/api/v1/presentation/practice-plan` |
| GET | `/api/v1/presentation/practice-plans` |
| PUT | `/api/v1/presentation/practice-plan/{key}` |
| DELETE | `/api/v1/presentation/practice-plan/{key}` |
| POST | `/api/v1/presentation/session/{key}/analyze` |
| GET | `/api/v1/ai/hardware` |
| GET | `/api/v1/ai/providers` |
| GET | `/api/v1/ai/models` |
| GET | `/api/v1/ai/models/{key}/capabilities` |
| GET | `/api/v1/ai/settings` |
| PUT | `/api/v1/ai/settings` |
| POST | `/api/v1/tryon/validate` |
| POST | `/api/v1/garments/upload` |
| POST | `/api/v1/garments/preprocess` |
| GET | `/api/v1/garments/{key}` |
| DELETE | `/api/v1/garments/{key}` |
| POST | `/api/v1/tryon/generate` |
| GET | `/api/v1/tryon/jobs/{key}` |
| DELETE | `/api/v1/tryon/jobs/{key}` |
| POST | `/api/v1/tryon/jobs/{key}/cancel` |
| GET | `/api/v1/tryon/jobs/{key}/result` |
| DELETE | `/api/v1/ai/session` |
| GET | `/api/v1/clothing/{key}/size-chart` |
