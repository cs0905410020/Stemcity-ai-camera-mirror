"""Sample the actual backend's own process metrics, not its Windows launcher."""
import argparse
import json
import time
from pathlib import Path
import httpx

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--seconds',type=int,default=1800);parser.add_argument('--port',type=int,default=8011);parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    start=time.monotonic();samples=[]
    with httpx.Client(timeout=10) as client:
        while time.monotonic()-start<args.seconds:
            value=client.get(f'http://127.0.0.1:{args.port}/api/v1/system/metrics');value.raise_for_status()
            samples.append({'elapsed_s':round(time.monotonic()-start,2),**value.json()})
            args.output.write_text(json.dumps({'actual_seconds':round(time.monotonic()-start,2),'source':'backend /system/metrics; browser excluded','samples':samples},indent=2),encoding='utf-8')
            time.sleep(min(15,max(0,args.seconds-(time.monotonic()-start))))
