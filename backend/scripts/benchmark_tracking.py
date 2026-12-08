"""Real CPU inference benchmark on explicitly blank test frames, not webcam FPS."""
import argparse
import base64
import json
import statistics
import sys
import time
from pathlib import Path
import cv2
import numpy as np
import psutil
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.core.config import Settings
from app.schemas.tracking import Frame
from app.services.tracking import TrackingService


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--frames',type=int,default=20);parser.add_argument('--output',type=Path);parser.add_argument('--hands',action='store_true');parser.add_argument('--coaching',action='store_true');args=parser.parse_args()
    if not 2<=args.frames<=100:parser.error('Use 2–100 frames')
    _,jpeg=cv2.imencode('.jpg',np.zeros((360,640,3),np.uint8));image=base64.b64encode(jpeg).decode()
    process=psutil.Process();service=TrackingService(Settings());times=[];cpu_start=sum(process.cpu_times()[:2]);start=time.perf_counter()
    try:
        for i in range(args.frames):
            result=service.process(Frame(type='frame',frame_id=i,timestamp=i*67,image=image,hands=args.hands,coaching=args.coaching))
            if any(status.state!='ready' for status in result.models.values()):raise RuntimeError('Actual model initialization failed')
            assert not result.face and not result.pose,'Blank benchmark must not synthesize detections'
            times.append(result.processing_ms)
        duration=time.perf_counter()-start
        warm=times[1:]
        report={'source':'actual-native-inference-blank-frames','frames':args.frames,'coaching_enabled':args.coaching,'hands_enabled':args.hands,'camera_fps':None,'live_tracking_fps':None,'human_alignment':'not validated; no camera exposed to test browser','cold_inference_ms':times[0],'warm_median_ms':statistics.median(warm),'warm_p95_ms':sorted(warm)[min(len(warm)-1,int(.95*len(warm)))],'blank_inference_throughput_fps':len(warm)/(sum(warm)/1000),'benchmark_process_cpu_percent':100*(sum(process.cpu_times()[:2])-cpu_start)/duration,'benchmark_process_rss_mb':process.memory_info().rss/1024**2,'measured_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'note':'Isolated benchmark process, 640x360 blank JPEG; excludes browser rendering/network and is not a live-person performance result.'}
        text=json.dumps(report,indent=2);print(text)
        if args.output:args.output.write_text(text+'\n',encoding='utf-8')
    finally:service.close()


if __name__=='__main__':main()
