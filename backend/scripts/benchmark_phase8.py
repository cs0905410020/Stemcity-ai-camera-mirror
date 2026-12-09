"""Actual preprocessing/hardware measurements using repository-owned garment art, never AI claims."""
import json
import statistics
import sys
import time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import psutil
import numpy as np
from PIL import Image
from app.services.virtual_tryon.hardware import hardware
from app.services.virtual_tryon.images import GarmentPreprocessingService,ImageQualityService
from app.services.virtual_tryon.segmentation import HumanSegmentationService
from app.services.virtual_tryon.providers import LocalAITryOnProvider
from app.core.config import settings


def main():
    measurements=[];mask_times=[];process=psutil.Process()
    with Image.open(Path(__file__).resolve().parents[1]/'assets/clothing/shirt.png') as source:image=source.convert('RGBA')
    for _ in range(20):
        start=time.perf_counter();GarmentPreprocessingService().process(image);ImageQualityService().assess(image);measurements.append((time.perf_counter()-start)*1000)
        start=time.perf_counter();HumanSegmentationService().refine(np.ones((360,640),np.float32),256,144);mask_times.append((time.perf_counter()-start)*1000)
    value={'hardware':hardware.detect(),'provider':LocalAITryOnProvider(settings).check_availability(),'preprocessing':{'source':'repository-owned sample shirt art, 20 iterations','median_ms':round(statistics.median(measurements),2),'p95_ms':round(sorted(measurements)[18],2)},'person_mask_refinement':{'source':'constant synthetic probability mask; not inference','median_ms':round(statistics.median(mask_times),3)},'rss_mb':round(process.memory_info().rss/1024**2,2),'ai_model_initialization_ms':None,'ai_inference_ms':None,'ai_output_quality':'not evaluated; model unavailable','camera_fps_during_generation':None,'gpu_inference_benchmark':None}
    print(json.dumps(value,indent=2));(Path(__file__).resolve().parents[2]/'docs/phase8-benchmark.json').write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':main()
