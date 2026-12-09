"""Bounded hardware probes. Never import a heavy inference runtime in the web process."""
import importlib.util
import json
import os
import platform
import shutil
import subprocess
import time
import psutil


class HardwareDetectionService:
    def __init__(self):self.cached=None;self.checked=0.
    def runtime(self,executable):
        if not executable.is_file():return {'available':False,'reason':'Isolated AI Python is not installed','cuda_available':None,'devices':[]}
        code='import json,torch;print(json.dumps({"available":True,"torch_version":torch.__version__,"cuda_available":torch.cuda.is_available(),"cuda_runtime":torch.version.cuda,"devices":[torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())],"bf16":torch.cuda.is_bf16_supported() if torch.cuda.is_available() else False}))'
        try:
            result=subprocess.run([str(executable.resolve()),'-c',code],capture_output=True,text=True,timeout=8,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),check=True)
            return json.loads(result.stdout.strip())
        except (OSError,ValueError,subprocess.SubprocessError):return {'available':False,'reason':'Isolated PyTorch probe failed or timed out; device availability is unverified','cuda_available':None,'devices':[]}
    def detect(self)->dict:
        if self.cached and time.monotonic()-self.checked<30:return self.cached
        memory=psutil.virtual_memory();gpus=[];errors=[]
        executable=shutil.which('nvidia-smi')
        if executable:
            try:
                output=subprocess.run([executable,'--query-gpu=name,memory.total,memory.free,compute_cap','--format=csv,noheader,nounits'],capture_output=True,text=True,timeout=4,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),check=True)
                for row in output.stdout.strip().splitlines():
                    name,total,free,compute=[x.strip() for x in row.split(',')]
                    gpus.append({'manufacturer':'NVIDIA','name':name,'vram_total_mb':int(total),'vram_free_mb':int(free),'compute_capability':compute,'bf16_hardware':float(compute)>=8})
            except (OSError,ValueError,subprocess.SubprocessError):errors.append('NVIDIA probe unavailable; VRAM is unknown')
        elif os.name=='nt':errors.append('No NVIDIA probe; other GPU details are unknown')
        result={'os':platform.platform(),'cpu_architecture':platform.machine(),'cpu_name':platform.processor(),'physical_cores':psutil.cpu_count(logical=False),'logical_cores':psutil.cpu_count(),'ram_total_mb':round(memory.total/1024**2),'ram_available_mb':round(memory.available/1024**2),'gpus':gpus,'torch_installed_in_web_environment':importlib.util.find_spec('torch') is not None,'cuda_runtime_available':None,'pytorch_devices':None,'onnxruntime_installed':importlib.util.find_spec('onnxruntime') is not None,'supported_model_devices':['cpu','cuda'],'unsupported_model_devices':['directml','mps','onnxruntime'],'precision_note':'FASHN uses BF16 on supported CUDA hardware, otherwise FP32. No blanket FP16/quantization support.','recommended_mode':'live','experimental_video_available':False,'errors':errors,'measured_at':time.time()}
        self.cached=result;self.checked=time.monotonic();return result


hardware=HardwareDetectionService()
