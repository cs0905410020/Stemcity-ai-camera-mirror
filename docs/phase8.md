# Phase 8 — enhanced preview and optional AI try-on

Status on 8 December 2026: **partially implemented; photorealistic generation is not validated and remains disabled on this workstation.** The user confirmed that the proposed evaluation server has not been deployed. Phase 9 has not started.

## Available functionality

- **Live** remains the default CPU landmark renderer. Existing camera, clothing, grooming, eyewear, accessories, comparison, assistant and presentation features are retained.
- **Enhanced** adds an 8×8 body-aware triangular garment mesh using existing garment anchors and shoulder/hip geometry. It narrows/widens the garment toward observed hips, preserves adjustment direction and reuses the same tracked person and camera. Optional scene brightness adaptation affects only the garment (bounded 0.8–1.12 brightness multiplier). Existing forearm-capsule/person-mask occlusion is separately selectable. This remains approximate 2D rendering.
- The existing MediaPipe primary-person mask receives small-hole closing and soft-edge refinement. No second live tracking model or camera stream is created. This is person/background segmentation, not semantic arm, hair, face or clothing parsing.
- **AI Realistic** exposes a confirmed still-frame workflow, provider/hardware reports, image pixel-quality checks, bounded asynchronous jobs, cancel/retry/regenerate controls and an honestly disabled generation button when no provider is configured.
- Uploaded JPEG/PNG/WebP garment images support actual content/dimension validation, alpha preservation, crop, rotation, optional GrabCut foreground estimation and session-local preprocessing cache. Uploads are temporary. Their use in AI generation requires an available provider; uploaded garments do not become live catalogue items automatically.
- Live layers support a pinned shirt/T-shirt under a blazer/jacket, followed by the existing neck/accessory layers. Layer configurations participate in capture and restoration. Visibility of inner fabric depends on outer-asset transparency; no fabric/occlusion realism is claimed.
- Visual XS–XXL/custom and slim/regular/relaxed/oversized presets change live illustration scale only. A manufacturer size-chart endpoint returns actual stored rows or a clear unavailable notice; no manufacturer measurements are invented.
- Generated-result plumbing supports original/lightweight/AI comparisons using a reused source frame, two-result comparison, zoom/enlarged preview, local download and consented gallery integration. AI badges and model metadata survive renaming. Uploaded AI garments have no restorable live catalogue item, so Apply Look is disabled for them. **These result workflows are not validated with a real generated result yet.**
- English/Hindi/Hinglish voice/text commands use the existing structured allowlist. Commands cannot bypass image consent or claim unavailable generation succeeded.

## Model evaluation and licensing

Official documentation was checked on **2026-12-08**. The runtime registry is `backend/app/services/virtual_tryon/registry.py` and is available through `/api/v1/ai/models`.

| Candidate | Official sources and license | Compatibility decision |
| --- | --- | --- |
| FASHN VTON 1.5 | [Code](https://github.com/fashn-AI/fashn-vton-1.5), [weights](https://huggingface.co/fashn-ai/fashn-vton-1.5), Apache-2.0 at the top level | Initial **evaluation adapter**. Native 576×864; official CPU/CUDA path; BF16 on compatible newer CUDA GPUs, otherwise FP32. Single upper-body garment enabled. No local quality/latency inference benchmark obtained. |
| FASHN human parser | [License notice](https://github.com/fashn-AI/fashn-human-parser#license), [SegFormer license](https://github.com/NVlabs/SegFormer/blob/master/LICENSE) | Bundled parser inherits a **non-commercial research/evaluation** use restriction. Therefore the complete local/self-hosted FASHN pipeline is blocked when `MIRROR_AI_DEPLOYMENT=commercial`. The top-level Apache license does not clear its dependencies. |
| IDM-VTON | [Official repository](https://github.com/yisol/IDM-VTON), CC BY-NC-SA 4.0 code/checkpoints | Not installed/enabled for commercial deployment. Separate older GPU/dependency environment would be required. No comparative output evaluation performed. |
| CatVTON | [Official weight card](https://huggingface.co/zhengchong/CatVTON), CC BY-NC-SA 4.0 | Not installed/enabled. Card describes under 8 GB VRAM at 1024×768, not a promise for this 2 GB Pascal card. No CPU or native Windows validation performed. |
| OOTDiffusion | [Repository](https://github.com/levihsu/OOTDiffusion), [non-commercial license](https://github.com/levihsu/OOTDiffusion/blob/main/LICENSE) | Not installed/enabled. Official setup uses Python 3.10 and older Torch, and notes Linux testing; it is kept outside the mirror environment. Checkpoint redistribution/dependency rights need separate review. |
| StableVITON | [Official README](https://github.com/rlawjdghek/StableVITON), CC BY-NC-SA 4.0 code notice | Not installed/enabled. Older CUDA/preprocessing dependency stack; separate checkpoint rights need review. No local performance or quality results. |
| FASHN hosted API | [Official v1.6 contract](https://docs.fashn.ai/api-reference/tryon-v1-6), [privacy](https://docs.fashn.ai/api-overview/data-retention-privacy) | Optional adapter for `tryon-v1.6`, requires server-side key, operator terms review and separate session/per-generation image consent. No API account, paid call or generated result was used. Provider commercial terms are separate from open-weight licenses. |

Descriptions of identity/detail preservation are model objectives, not validated guarantees. No comparative garment-quality rankings, identity-preservation scores or model benchmarks are fabricated. Retain license/NOTICE/attribution information for every deployed component. Further commercial rights review is required before a production photorealistic pipeline can be enabled.

The optional installation is pinned to official FASHN source commit `194a30deb69ebf9acc445a13a8695a0d85aa16ea`, resolved by `git ls-remote` on the verification date. Code/weight/dependency changes require renewed review.

## Actual hardware and measurements

Direct workstation probes reported:

- Windows build 26300, AMD64; Intel Core i9-10980XE, **18 physical cores / 36 logical threads**.
- **31.8 GiB total RAM**. Free RAM varied; the saved benchmark had about **7.9 GiB** available.
- NVIDIA **Quadro P600**, **2048 MiB VRAM**, compute capability **6.1**. Free VRAM varied from approximately 376–470 MiB in the recorded checks. BF16 hardware support is absent.
- PyTorch/ONNX Runtime are absent from the web environment; the separate AI interpreter and weights are not installed. CUDA/PyTorch execution is not claimed merely because an NVIDIA driver is present.

[Raw measured report](phase8-benchmark.json): 20 iterations on repository-owned sample shirt art measured **72.98 ms median / 82.48 ms p95** for garment preprocessing plus pixel quality checks; mask refinement measured **1.730 ms median** on a constant synthetic probability mask. Benchmark RSS was **77.34 MB**. These are CPU preprocessing measurements, not person segmentation inference or AI generation.

Real model initialization/inference time, GPU generation latency/VRAM, camera FPS during generation and output quality remain **unmeasured**. The current application guard requires at least 12 GB available RAM and, for CUDA mode, 8 GB free NVIDIA VRAM. These are conservative application policies, not vendor-certified minimum requirements. No attempt was made to exhaust this machine's RAM/VRAM.

## Installation and daily use

The normal application requires **no advanced AI installation**:

```powershell
# Backend terminal, from repository root
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1
```

```powershell
# Separate frontend terminal
cd frontend
npm.cmd install
npm.cmd run dev
```

Open [localhost:4091](http://localhost:4091). Do not start duplicate servers on occupied ports. In the wardrobe, choose Live, Enhanced or AI Realistic. Hardware/provider settings are collapsible. Enhanced mode is optional; reduce requested tracking FPS on slow hardware. Scene lighting adaptation and experimental occlusion can be disabled independently.

### Optional isolated model setup — research/evaluation only

Do not install model-specific Torch, ONNX or OpenCV dependencies into `backend/.venv`. On a suitable evaluation machine:

```powershell
# From backend; choose a Python supported by the upstream model.
py -3.12 -m venv .venv-ai
.\.venv-ai\Scripts\python.exe -m pip install -r requirements-ai-fashn.txt
# CPU-only installation: upstream recommends replacing the GPU ONNX package.
.\.venv-ai\Scripts\python.exe -m pip uninstall onnxruntime-gpu
.\.venv-ai\Scripts\python.exe -m pip install onnxruntime
.\.venv-ai\Scripts\python.exe -m pip check

# Obtain the matching official download utility, including its license notices.
git clone https://github.com/fashn-AI/fashn-vton-1.5.git .runtime/fashn-source
git -C .runtime/fashn-source checkout 194a30deb69ebf9acc445a13a8695a0d85aa16ea
.\.venv-ai\Scripts\python.exe .runtime/fashn-source/scripts/download_weights.py --weights-dir models/fashn-vton-1.5
```

The official download utility retrieves the try-on weights, DWPose ONNX weights and human parser cache. This is an explicit setup download, not an inference-time download. Worker execution sets `HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1`; missing local files/cache cause failure. No camera image is involved in model setup.

For an actually supported NVIDIA machine, install a compatible PyTorch/CUDA wheel using [the official PyTorch installation selector](https://pytorch.org/get-started/locally/) and upstream ONNX Runtime GPU requirements in the isolated environment; retain the GPU ONNX package rather than executing the CPU replacement commands. The P600 is not a validated target. DirectML, MPS, ONNX export, quantization and blanket FP16 conversion are **not implemented** for this model. Only the model's documented BF16/FP32 behavior is used.

Set the backend environment explicitly:

```dotenv
MIRROR_AI_ENABLED=true
MIRROR_AI_DEPLOYMENT=development
MIRROR_AI_PYTHON=.venv-ai/Scripts/python.exe
MIRROR_AI_WEIGHTS=models/fashn-vton-1.5
MIRROR_AI_DEVICE=cpu
MIRROR_AI_ALLOW_CPU=true
```

Use `.venv-ai/bin/python` on Linux. For validated CUDA hardware use `MIRROR_AI_DEVICE=cuda`; the CPU opt-in flag is unnecessary then. `development` is an evaluation-use designation, not permission to commercially use a restricted dependency. Restart the backend and refresh capabilities. Configured availability is not a successful inference result; runtime errors remain possible.

### Optional self-hosted worker

No worker is deployed at `stemcity.ai`. Read-only checks returned its public STEM education website, and 404 HTML responses for `/openapi.json` and `/generate`. No camera/garment data was sent there, no credentials were sent, and the domain was not configured as an inference provider. The user subsequently confirmed “not deployed”.

`backend/scripts/ai_remote_server.py` implements the adapter's evaluation contract. On the suitable evaluation server, configure the isolated model paths/device above and a strong `MIRROR_AI_REMOTE_KEY` locally. Run from `backend` with the web environment:

```powershell
.\.venv\Scripts\python.exe -m uvicorn scripts.ai_remote_server:app --host 127.0.0.1 --port 8010
```

A remote deployment requires an authenticated HTTPS reverse proxy; the supplied command intentionally binds to loopback. Body limits/authentication apply before image JSON parsing. One model process runs at a time; busy workers return 429. Keep commercial mode blocked until dependency rights are resolved. Deployment, GPU/runtime setup, TLS, remote load tests and actual inference have **not** been executed here.

On the mirror backend set:

```dotenv
MIRROR_AI_REMOTE_URL=https://your-actual-worker.example
MIRROR_AI_REMOTE_KEY=configure-locally-do-not-commit
```

The adapter sends `POST <base>/generate` with bearer authentication and JSON `{person_image, garment_image, options:{quality,seed,...}}`. Images are bounded base64 PNG/JPEG/WebP content, not arbitrary URLs. It expects `{image: "base64 or data URI"}`. It does not assume a public website or a differently shaped FASHN-compatible endpoint implements this contract. Only HTTPS remote URLs or loopback HTTP are accepted; TLS checks remain enabled. Custom-provider URL/key configuration is server-side.

### Optional external FASHN API

Set `MIRROR_AI_EXTERNAL_KEY` locally and review account, commercial, privacy and retention terms before setting `MIRROR_AI_EXTERNAL_TERMS_REVIEWED=true`. In the UI, select the provider, disable local-only and explicitly consent to the identified destination. Each generation still asks for image consent. The header shows remote opt-in rather than an unconditional local-processing claim.

The adapter follows `/v1/run` and `/v1/status/{id}`, requests base64 PNG output and conservative moderation, uses one output and fixed supported quality/seed options. It never fetches arbitrary returned URLs. Cancellation stops local polling; remote execution/billing/deletion cannot be guaranteed. Provider retention differs from the mirror's temporary-file retention. No paid request was performed.

## Garments, quality and generation

Prefer a front-view product photograph or clean transparent flat-lay. The built-in sample garments are approximate illustrations, not evidence of photorealistic product transfer. Preserve logos/patterns in the source image and inspect any background removal. GrabCut estimates a foreground object; it does not identify collars, sleeves, buttons or garment categories. Orientation and category are user-supplied. Arbitrary printed-pattern and logo fidelity need real model output evaluation.

Uploads accept actual JPEG/PNG/WebP, at most 6 MB, 4096 px per side / 12 megapixels, no animation, and minimum dimensions. Processed garments are bounded to 1536 px; alpha/crop pixels and source details are preserved where possible. Crop/rotation/background settings are cached within a private session. No upload is persisted to the catalogue/database automatically.

AI still generation asks for temporary frame-processing consent before capture/upload. It requires current face/shoulder tracking from the **existing** pipeline and blocks detected multiple-person frames; the existing person selector is not a biometric identity verifier. Pixel checks measure resolution, brightness and edge detail, with explicit override for non-critical warnings. Pixel quality is not a successful person/garment semantic analysis. No physically inaccessible arm pose is required.

The same source frame can be reused for candidates. The camera continues displaying locally; generation never receives a continuous camera stream. Catalogue color/pattern texture preparation is reused for the selected garment. Uploaded garment colors are retained. Only one garment is sent to the model. Compatible live configurations can be restored; generated pixels do not become live fabric simulation.

## Jobs, privacy and database

Jobs use an in-process bounded queue: one running model process, up to two waiting, at most one active job per session, three generation submissions/minute per session, and 20 retained jobs globally. General API write limits remain. Job states are queued/preparing/loading-model/processing/finalizing/completed/failed/cancelled/expired; progress is null unless measured. No fake countdown or percentage is shown.

Each local inference starts the model in an isolated subprocess with four CPU threads, and cancellation/timeout kills that process before releasing resources. The event loop/MediaPipe worker does not initialize the diffusion model. Per-job model initialization favors isolation/recoverability; cross-job GPU model caching is not implemented and cold-start latency remains a limitation. Job failure surfaces structured unavailable/memory/timeout/input/provider errors. Retrying/regenerating is user-initiated, avoiding silent duplicate paid submissions.

The browser creates a 256-bit session token held only in memory. Jobs/uploads/results require it in `X-Mirror-Session`. Cross-session access returns 404; internal paths/tokens are omitted from responses, images are `no-store`, and CORS explicitly allows only configured origins. Provider secrets stay in environment variables, never database JSON or frontend bundles.

Person/garment job inputs are deleted before completion is published. Results default to a ten-minute temporary lifetime, configurable 60–1800 seconds; expiry is checked on access and cleanup runs every 15 seconds. Startup also removes old generated job directories after a crash, and normal shutdown cleans current jobs. Temporary upload memory is bounded to 30 garments / 80 MB globally. Application exit attempts session cleanup, with server expiry as fallback. The browser result list holds at most four current-session candidates; clearing the AI session releases URLs and source images. Explicit gallery persistence remains a separate Phase 6 consent flow. Downloads are user-owned files and are not erased by server cleanup.

Migration **0006** adds only `garment_size_charts` with garment FK, size label/unit and manufacturer-provided JSON measurements. No fabricated charts are seeded. Jobs/configuration/results are ephemeral and therefore no redundant persistent biometric/media/job tables are created. There are no new mandatory packages. The optional AI requirements file is separate.

Shared kiosk deployments must expose an explicit end-user session boundary and invoke the clear-session action before another user. An unattended kiosk/idle-logout deployment has not been validated. No intimate-removal or free-form body/face modification action is exposed. Optional external moderation is conservative; arbitrary uploaded content is not semantically moderated by the local evaluator, so unrestricted public/kiosk AI deployment is not signed off.

## API surface

| Routes under `/api/v1` | Method / behavior |
| --- | --- |
| `/ai/hardware`, `/ai/providers`, `/ai/models`, `/ai/models/{id}/capabilities` | GET measured hardware, isolated runtime probe, configured availability and license/capability registry |
| `/ai/settings` | GET/PUT private, ephemeral settings; enabling remote images requires explicit confirmation |
| `/tryon/validate`, `/tryon/generate` | POST pixel quality / consented bounded job creation |
| `/tryon/jobs/{id}`, `/tryon/jobs/{id}/result` | GET private status / completed PNG |
| `/tryon/jobs/{id}/cancel`, `/tryon/jobs/{id}` | POST cancel / DELETE temporary job and media |
| `/garments/upload`, `/garments/preprocess` | POST validated temporary garment / crop/rotation/foreground preparation |
| `/garments/{id}` | GET/DELETE private temporary garment |
| `/clothing/{id}/size-chart` | GET actual manufacturer chart or unavailable notice |
| `/ai/session` | DELETE temporary jobs, uploads and privacy settings for the current session |

Large image requests have an 8.2 MB JSON request bound; the authenticated optional worker permits at most 16.2 MB for its two-image request. Existing assistant/tracking limits remain independent. Generated schemas are exported into `shared/api-contracts`.

## Voice commands

The `ai_tryon` allowlist supports generate/regenerate/cancel/download/original/live/enhanced/compare. Examples: “Show realistic preview”, “Generate an AI try-on”, “Try this shirt using AI”, “Show me a realistic black blazer”, “Generate another preview”, “Compare AI outfits”, “Show original appearance”, “Cancel generation”, “Download this look”, “Return to live mirror”.

Hindi/Hinglish examples: “यथार्थ पूर्वावलोकन दिखाओ”, “एआई ट्राय ऑन बनाओ”, “जनरेशन रद्द करो”, “लाइव मिरर पर वापस जाओ”, “realistic preview dikhao”, “ai try on banao”, “generation band karo”, “live mirror par wapas jao”. These map to the same validated operations. Unavailable providers and unavailable results return explanations. Generating by voice still invokes image-consent UI.

## Validation and remaining acceptance

Executed software checks: **69 backend tests**, **147 frontend tests across 32 files**, strict TypeScript, ESLint, production build, additive migration/drift check and `pip check` passed. New tests cover image decoding/size/type, actual alpha/GrabCut processing, private asset access, consent enforcement, job success cleanup, cancellation, timeouts, memory failure, expiry, queue/session bounds, mask refinement, hardware probe parsing, multilingual commands, mesh geometry and base/outer capture/restoration. Existing Phase 1–7 suites remain included. Backend tests emit one upstream Starlette/httpx deprecation warning.

Job success tests use explicitly named provider doubles to test orchestration; their images are **not model-generated outputs**. Remote and external generation adapters have not been exercised against a real provider. Worker model loading, output validation with genuine AI results, cancellation during GPU kernels and remote deployment require follow-up validation.

Real native WebSocket smoke returned face/pose/hand models ready and empty detections on a blank frame, with honest unavailable coaching results. An earlier cold check measured **1089.0 ms**; the final post-edit smoke measured **251.4 ms**. A prior attempt was interrupted by the development reloader (1012); retry succeeded. These individual checks verify native initialization/transport, not steady-state FPS or human tracking accuracy.

The running browser successfully rendered the new mode selector, correctly reported 18 cores / 31.8 GB / Quadro P600 and disabled generation for all unconfigured providers. A source-encoding regression found in that check was repaired; the production build subsequently passed. The browser file-upload automation timed out, so its result is **not** counted as a UI upload pass. API upload/preprocessing tests passed. No new physical webcam run, enhanced alignment assessment or model-output photo was obtained in this phase; the earlier Phase 7 controlled webcam check remains historical.

Outstanding implementation/acceptance:

- Deploy a compatible evaluation worker or configure a consented provider, then generate a **real** result from appropriately licensed/consented images. Inspect identity/body/background preservation, collars/sleeves, logos/textures, colors and occlusion across garments/poses/light. No photorealistic success is claimed until then.
- Obtain a commercially permitted **complete** model/dependency stack or separately reviewed hosted-service arrangement. The bundled local parser restriction is unresolved.
- Full semantic body-part parsing, garment semantic/orientation recognition, sleeve/collar correspondence, realistic multi-layer diffusion, calibrated body measurements and physical sizing are not implemented. Current live transforms use normalized geometry and visual scale, not physical measurements.
- Advanced AI grooming, GLB/GLTF/3D eyewear, GPU live warping, dense correspondence/TPS, temporal photorealistic video, model offloading/quantization/ONNX conversion are unavailable. Their experimental/provider boundaries remain disabled; existing 2D fallbacks work.
- Complete browser upload/cancel/result-gallery/export/privacy interaction, 1080×1920 target-display and long-session performance checks with physical camera hardware. Measure camera FPS, CPU/RAM and VRAM during actual generation; preprocessing benchmarks cannot substitute for them.

**Phase 9 readiness: not ready.** Phase 8's available infrastructure/software checks are delivered, but genuine model inference, visual/hardware validation and several advanced features remain open. No Phase 9 work was performed.

## File inventory

New backend files: `app/schemas/ai.py`, `app/api/routes/ai.py`, `app/core/worker_guard.py`, `app/services/virtual_tryon/{hardware,images,registry,providers,jobs,segmentation}.py`, `scripts/{ai_worker,ai_remote_server,benchmark_phase8}.py`, `requirements-ai-fashn.txt`, migration `0006_ai_tryon.py`, `tests/test_ai_tryon.py`.

Backend changes: configuration/env example, application lifespan/router/CORS, request limits, system phase status, existing tracking-mask refinement, entity models, assistant schema/parser, schema exporter, migration tests and isolated integration-test client identities.

New frontend files: `src/types/ai.ts`, `src/services/{ai,ai-commands}.ts`, `src/services/rendering/enhanced-warp.ts`, `src/hooks/use-ai-try-on.ts`, `src/components/clothing/ai-realistic-preview.tsx`, `src/app/phase-eight.css`, `src/services/{ai,clothing-layers}.test.ts`.

Frontend changes: canonical try-on store, shared live/saved render sources and overlay engine, mirror root/privacy header, capture/look restoration, snapshot/gallery metadata, comparison labels/Apply Look restrictions, optional assistant command port and command validation/execution. Shared command/intent JSON and generated AI/action schemas were extended. README, architecture/validation documentation, `.gitignore` and the raw benchmark report were updated. Earlier Phase 1–7 changes in the working tree were preserved.
