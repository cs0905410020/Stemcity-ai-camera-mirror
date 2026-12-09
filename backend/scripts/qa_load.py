"""Bounded read-only HTTP load against the disposable QA backend."""
import asyncio
import json
import statistics
import time
from pathlib import Path
import httpx

async def main():
    semaphore=asyncio.Semaphore(8);latencies=[];failures=[];start=time.perf_counter()
    async with httpx.AsyncClient(base_url='http://127.0.0.1:8011',timeout=10) as client:
        async def request(index):
            async with semaphore:
                before=time.perf_counter()
                try:
                    response=await client.get(['/api/v1/health','/api/v1/settings','/api/v1/clothing'][index%3]);response.raise_for_status();response.json()
                    latencies.append((time.perf_counter()-before)*1000)
                except Exception as error:failures.append(str(error))
        await asyncio.gather(*(request(i) for i in range(240)))
    result={'requests':240,'concurrency':8,'successful':len(latencies),'failures':failures,'duration_seconds':time.perf_counter()-start,'median_ms':statistics.median(latencies),'p95_ms':sorted(latencies)[int(.95*(len(latencies)-1))],'scope':'read-only local HTTP while blank-frame WS soak is running; not public-network capacity'}
    path=Path(__file__).resolve().parents[2]/'reports/testing/raw/http-load.json';path.write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result,indent=2))
    if failures:raise SystemExit(1)

if __name__=='__main__':asyncio.run(main())
