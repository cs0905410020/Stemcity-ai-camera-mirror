# Actual performance measurements

CPU native MediaPipe benchmark: 100 blank 640×360 JPEG frames, face/pose/coaching/hands enabled. Cold 1562.5 ms; warm median 56.9 ms; p95 71.3 ms; isolated throughput 18.10 FPS; RSS 271.85 MB. This is not live webcam/rendering FPS and does not measure a person's alignment.

Bounded HTTP load while tracking ran: 240/240 successful reads, concurrency 8, 1.51 seconds, median 34.39 ms / p95 65.07 ms. No public-network throughput claim.

30-minute WS inference soak: {"source": "real WebSocket/native MediaPipe, synthetic blank 640x360 JPEG, 5 FPS target", "requested_seconds": 1800, "actual_seconds": 1800.02, "frames": 8623, "connections": 29, "failures": [], "latency_median_ms": 77.99999999951979, "latency_p95_ms": 78.99999999972351, "inference_median_ms": 69.0, "status": "PASS", "physical_camera": false, "audio": false}

Resource sampling: 100 actual-backend samples; RSS min 183.20 / max 344.16 / last 183.20 MB over 1489.95 seconds. Use [backend-resources.json](raw/backend-resources.json), sampled from the backend's own metrics endpoint. The first soak's embedded psutil sampler accidentally selected the small Windows Python launcher; those embedded `rss_mb`/thread values are invalid for backend memory and are excluded from conclusions. The script is corrected for future runs. Browser, microphone and GPU memory are not included. Allocator fluctuations over a short run do not prove absence of leaks.

2/8/24-hour physical kiosk tests were not executed. Scripts accept their actual durations; no extrapolated stability pass is claimed. Photorealistic inference latency, GPU utilization, clothing quality and camera FPS during real generation remain unmeasured because no real model is available.
