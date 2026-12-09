"""Timed real WS inference on blank frames; no physical media or user database.

Start qa_server.py on 8011 first. A 30-minute run is --seconds 1800.
2h/8h/24h runs use 7200/28800/86400; do not infer those results from shorter runs.
"""
import argparse
import asyncio
import base64
import json
import statistics
import time
from pathlib import Path
import cv2
import httpx
import numpy as np
from websockets.asyncio.client import connect

async def main():
    parser=argparse.ArgumentParser();parser.add_argument('--seconds',type=int,default=1800);parser.add_argument('--port',type=int,default=8011);parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    _,encoded=cv2.imencode('.jpg',np.zeros((360,640,3),np.uint8));image=base64.b64encode(encoded).decode()
    start=time.monotonic();latencies=[];inference=[];samples=[];failures=[];frames=0;reconnects=0
    async with httpx.AsyncClient(timeout=10) as client:
        while time.monotonic()-start<args.seconds:
            try:
                async with connect(f'ws://127.0.0.1:{args.port}/ws/tracking',origin='http://localhost:4091',max_size=450000) as ws:
                    reconnects+=1
                    for i in range(300):
                        if time.monotonic()-start>=args.seconds:break
                        before=time.monotonic()
                        await ws.send(json.dumps({'type':'frame','frame_id':i,'timestamp':i*200,'coaching':True,'hands':True,'image':image}))
                        result=json.loads(await asyncio.wait_for(ws.recv(),30))
                        assert result['type']=='tracking' and result['frame_id']==i
                        assert result['face']==result['pose']==[]
                        assert all(s['state']=='ready' for s in result['models'].values())
                        latencies.append((time.monotonic()-before)*1000);inference.append(result['processing_ms']);frames+=1
                        if frames%75==0:
                            health=await client.get(f'http://127.0.0.1:{args.port}/api/v1/health');health.raise_for_status()
                            metrics=await client.get(f'http://127.0.0.1:{args.port}/api/v1/system/metrics');metrics.raise_for_status()
                            samples.append({'elapsed_s':round(time.monotonic()-start,2),**metrics.json()})
                            args.output.with_suffix('.progress.json').write_text(json.dumps({'frames':frames,'elapsed_s':time.monotonic()-start,'samples':samples,'failures':failures}),encoding='utf-8')
                        await asyncio.sleep(max(0,.2-(time.monotonic()-before)))
            except Exception as error:
                failures.append({'elapsed_s':time.monotonic()-start,'error':str(error)})
                if len(failures)>=5:break
                await asyncio.sleep(1)
    duration=time.monotonic()-start
    report={'source':'real WebSocket/native MediaPipe, synthetic blank 640x360 JPEG, 5 FPS target','requested_seconds':args.seconds,'actual_seconds':round(duration,2),'frames':frames,'connections':reconnects,'failures':failures,'latency_median_ms':statistics.median(latencies) if latencies else None,'latency_p95_ms':sorted(latencies)[int(.95*(len(latencies)-1))] if latencies else None,'inference_median_ms':statistics.median(inference) if inference else None,'resource_samples':samples,'status':'PASS' if duration>=args.seconds and not failures else 'FAIL','physical_camera':False,'audio':False}
    args.output.write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in report.items() if k!='resource_samples'}))
    if report['status']=='FAIL':raise SystemExit(1)

if __name__=='__main__':asyncio.run(main())
