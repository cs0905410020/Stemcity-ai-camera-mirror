import asyncio
import base64
import json
import os
from pathlib import Path
from urllib.parse import urlparse
import httpx
from app.core.config import Settings
from .hardware import hardware
from .images import decode_image,png,fail
from .registry import MODELS


class VirtualTryOnProvider:
    name='base';model='';remote=False
    async def initialize(self):pass
    def check_availability(self)->dict:raise NotImplementedError
    def get_capabilities(self):return MODELS[0]
    def validate_inputs(self,category):
        if category not in MODELS[0]['categories']:fail('unsupported_garment','Only supported upper-body garments are enabled')
    async def preprocess(self,person,garment):return person,garment
    async def generate(self,person,garment,options,directory,state):raise NotImplementedError
    async def cancel(self):pass
    async def release(self):await self.cancel()


class LandmarkTryOnProvider(VirtualTryOnProvider):
    name='live';model='landmark-2d'
    def check_availability(self):return {'available':True,'reason':'Existing browser renderer; no image generation','execution':'browser'}


class EnhancedWarpingProvider(LandmarkTryOnProvider):
    name='enhanced';model='body-mesh-2d'
    def check_availability(self):return {'available':True,'reason':'Browser mesh warp with existing pose/person mask; approximate 2D preview','execution':'browser'}


class LocalAITryOnProvider(VirtualTryOnProvider):
    name='local';model='fashn-vton-1.5'
    def __init__(self,config:Settings):self.config=config;self.process=None
    def check_availability(self):
        s=self.config;reason=None;hw=hardware.detect()
        if s.ai_deployment=='commercial':reason='Bundled parser is restricted to non-commercial evaluation; commercial pipeline is blocked'
        elif not s.ai_enabled:reason='Local AI is disabled; install the isolated optional environment and enable it explicitly'
        elif not s.ai_python.is_file():reason='Isolated AI Python executable not found'
        elif not all((s.ai_weights/path).is_file() for path in ['model.safetensors','dwpose/yolox_l.onnx','dwpose/dw-ll_ucoco_384.onnx']):reason='Required local model/pose weights missing'
        elif s.ai_device=='cpu' and not s.ai_allow_cpu:reason='CPU evaluation requires explicit MIRROR_AI_ALLOW_CPU=true; latency is unbenchmarked'
        elif hw['ram_available_mb']<12000:reason='Less than 12 GB available RAM; conservative application memory guard'
        elif s.ai_device=='cuda' and not any(g['vram_free_mb']>=8000 for g in hw['gpus']):reason='At least 8 GB free NVIDIA VRAM required by this application guard; detected GPU is insufficient or unknown'
        return {'available':reason is None,'reason':reason or 'Configured for evaluation; runtime/model loading is verified only when a job starts','device':s.ai_device,'runtime_verified':False}
    async def generate(self,person,garment,options,directory,state):
        available=self.check_availability()
        if not available['available']:fail('model_unavailable',available['reason'],503)
        root=Path(directory);(root/'person.png').write_bytes(png(person));(root/'garment.png').write_bytes(png(garment));(root/'options.json').write_text(json.dumps(options),encoding='utf-8')
        worker=Path(__file__).resolve().parents[3]/'scripts'/'ai_worker.py'
        # Path is fixed in repository; no shell, user executable or arbitrary model import.
        env={**os.environ,'HF_HUB_OFFLINE':'1','TRANSFORMERS_OFFLINE':'1','OMP_NUM_THREADS':'4','MKL_NUM_THREADS':'4'}
        state('loading_model')
        self.process=await asyncio.create_subprocess_exec(str(self.config.ai_python.resolve()),str(worker.resolve()),'--directory',str(root.resolve()),'--weights',str(self.config.ai_weights.resolve()),'--device',self.config.ai_device,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL,env=env,creationflags=getattr(__import__('subprocess'),'CREATE_NO_WINDOW',0))
        async def status():
            while True:
                line=await self.process.stdout.readline()
                if not line:return
                if line.strip()==b'MIRROR_PROCESSING':state('processing')
        await status();code=await self.process.wait()
        if code:fail('generation_failed','Isolated model worker failed. Check installed dependencies, offline parser cache and available memory.',503)
        output=root/'result.png'
        if not output.is_file() or output.stat().st_size>12_000_000:fail('invalid_result','Provider did not return a bounded image',502)
        return decode_image(base64.b64encode(output.read_bytes()).decode())
    async def cancel(self):
        if self.process and self.process.returncode is None:
            try:self.process.kill()
            except ProcessLookupError:pass
            await self.process.wait()


class RemoteAITryOnProvider(VirtualTryOnProvider):
    name='remote';model='fashn-vton-1.5';remote=True
    def __init__(self,config):self.config=config
    def check_availability(self):
        parsed=urlparse(self.config.ai_remote_url)
        valid=bool(parsed.hostname and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment and (parsed.scheme=='https' or parsed.scheme=='http' and parsed.hostname in ['127.0.0.1','localhost']))
        permitted=self.config.ai_deployment!='commercial'
        return {'available':valid and permitted,'reason':'Configured self-hosted FASHN evaluation server; runtime unverified' if valid and permitted else 'Configure HTTPS remote server (or loopback HTTP); bundled parser blocks commercial use','runtime_verified':False,'destination':self.config.ai_remote_url if valid else None}
    async def generate(self,person,garment,options,directory,state):
        if not self.check_availability()['available']:fail('provider_unavailable','Remote evaluation provider is not configured or license permits no commercial deployment',503)
        state('processing')
        async with httpx.AsyncClient(timeout=self.config.ai_job_timeout,follow_redirects=False) as client:
            response=await client.post(self.config.ai_remote_url.rstrip('/')+'/generate',headers={'Authorization':'Bearer '+self.config.ai_remote_key},json={'person_image':base64.b64encode(png(person)).decode(),'garment_image':base64.b64encode(png(garment)).decode(),'options':options})
            response.raise_for_status()
            if len(response.content)>16_000_000:fail('invalid_result','Remote result exceeds image limit',502)
            return decode_image(response.json()['image'])


class ExternalAPITryOnProvider(RemoteAITryOnProvider):
    name='fashn';model='tryon-v1.6'
    def check_availability(self):return {'available':bool(self.config.ai_external_key and self.config.ai_external_terms_reviewed),'reason':'Configured external service; per-session image consent required; generation unverified' if self.config.ai_external_key and self.config.ai_external_terms_reviewed else 'FASHN API requires a server key and operator review of service/privacy/commercial terms','runtime_verified':False,'destination':'https://api.fashn.ai'}
    async def generate(self,person,garment,options,directory,state):
        if not self.check_availability()['available']:fail('provider_unavailable','Optional external provider is not enabled and terms-reviewed',503)
        state('processing');headers={'Authorization':'Bearer '+self.config.ai_external_key}
        async with httpx.AsyncClient(timeout=30,follow_redirects=False) as client:
            body={'model_name':'tryon-v1.6','inputs':{'model_image':'data:image/png;base64,'+base64.b64encode(png(person)).decode(),'garment_image':'data:image/png;base64,'+base64.b64encode(png(garment)).decode(),'category':'tops','garment_photo_type':'flat-lay','mode':{'fast':'performance','balanced':'balanced','high':'quality'}[options['quality']],'seed':options['seed'],'num_samples':1,'moderation_level':'conservative','return_base64':True}}
            response=await client.post('https://api.fashn.ai/v1/run',headers=headers,json=body);response.raise_for_status();prediction=response.json()['id']
            # No invented percentages. Cancellation stops local polling, not guaranteed remote billing/execution.
            while True:
                await asyncio.sleep(2);response=await client.get('https://api.fashn.ai/v1/status/'+prediction,headers=headers);response.raise_for_status()
                if len(response.content)>16_000_000:fail('invalid_result','External result exceeds image limit',502)
                payload=response.json()
                if payload['status']=='completed':
                    result=payload['output'][0]
                    if result.startswith('http'):fail('invalid_result','Provider returned a URL instead of requested base64; arbitrary result URLs are not fetched',502)
                    return decode_image(result)
                if payload['status'] in ['failed','canceled','cancelled']:fail('generation_failed','External provider failed or cancelled generation',502)


def provider(name,config):return {'local':LocalAITryOnProvider,'remote':RemoteAITryOnProvider,'fashn':ExternalAPITryOnProvider}[name](config)
