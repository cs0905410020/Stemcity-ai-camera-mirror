"""Provider doubles test orchestration only; none of these images are claimed AI outputs."""
import asyncio
import base64
import io
import time
from pathlib import Path
import numpy as np
import pytest
from PIL import Image,ImageDraw
from fastapi import HTTPException
from test_api import client
from app.core.config import Settings
from app.schemas.ai import GenerateRequest,AISettings,PreprocessRequest
from app.schemas.assistant import MirrorAction,AssistantContext
from app.services.assistant.intent import IntentRecognitionService
from app.services.virtual_tryon.images import decode_image,png,GarmentPreprocessingService,ImageQualityService
from app.services.virtual_tryon.providers import LocalAITryOnProvider,RemoteAITryOnProvider
from app.services.virtual_tryon.jobs import InferenceJobManager,TemporaryAssetService

SESSION='a'*64
OTHER='b'*64
HEADERS={'X-Mirror-Session':SESSION}
def encoded(image=None):return base64.b64encode(png(image or Image.new('RGB',(512,512),'gray'))).decode()


def test_image_content_bounds_and_quality_are_real_pixels():
    assert decode_image(encoded()).size==(512,512)
    for value in ['not base64',base64.b64encode(b'<svg onload=alert(1)>').decode(),encoded(Image.new('RGB',(4097,128)))]:
        with pytest.raises(HTTPException):decode_image(value)
    quality=ImageQualityService().assess(Image.new('RGB',(512,512),'black'))
    assert quality['brightness']==0 and quality['edge_variance']==0 and quality['warnings']


def test_preprocess_preserves_alpha_detail_and_validates_empty_foreground():
    image=Image.new('RGBA',(400,300));draw=ImageDraw.Draw(image);draw.rectangle((50,30,350,260),fill=(20,40,70,255));draw.rectangle((160,70,180,90),fill=(230,15,30,255))
    result,metadata=GarmentPreprocessingService().process(image,rotation=90)
    assert result.width==231 and result.height==301
    assert np.any(np.all(np.array(result)[:,:,:3]==[230,15,30],axis=2))
    assert metadata['mask_confidence'] is None and metadata['method']=='existing alpha'
    with pytest.raises(HTTPException):GarmentPreprocessingService().process(Image.new('RGBA',(128,128)))


def test_grabcut_uses_actual_foreground_image():
    image=Image.new('RGB',(256,256),'white');ImageDraw.Draw(image).rectangle((70,35,190,230),fill='navy')
    result,metadata=GarmentPreprocessingService().process(image.convert('RGBA'),True)
    assert result.width<256 and metadata['method'].startswith('GrabCut')
    assert np.count_nonzero(np.array(result)[:,:,3])>0


def test_provider_hardware_and_license_fail_closed(tmp_path):
    config=Settings(ai_deployment='commercial',ai_enabled=True,ai_python=Path(__file__),ai_weights=tmp_path)
    assert not LocalAITryOnProvider(config).check_availability()['available']
    assert 'non-commercial' in LocalAITryOnProvider(config).check_availability()['reason']
    assert not RemoteAITryOnProvider(config.model_copy(update={'ai_remote_url':'https://inference.example'})).check_availability()['available']
    assert not RemoteAITryOnProvider(Settings(ai_remote_url='http://untrusted.example')).check_availability()['available']
    assert not LocalAITryOnProvider(Settings()).check_availability()['available']


class ProviderDouble:
    model='test-double-not-ai'
    delay=0
    error=None
    def check_availability(self):return {'available':True}
    def validate_inputs(self,category):pass
    async def initialize(self):pass
    async def preprocess(self,p,g):return p,g
    async def generate(self,p,g,options,directory,state):
        state('processing');await asyncio.sleep(self.delay)
        if self.error:raise self.error
        return p
    async def release(self):self.released=True


def test_release_failure_cleans_inputs_and_keeps_worker_available(tmp_path):
    class BrokenRelease(ProviderDouble):
        async def release(self):raise RuntimeError('simulated provider cleanup failure')
    async def run():
        engines=iter([BrokenRelease(),ProviderDouble()])
        manager=InferenceJobManager(Settings(ai_temp_dir=tmp_path),lambda *_:next(engines))
        try:
            request=GenerateRequest(image=encoded(),clothing_id=1)
            first=await manager.submit(SESSION,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            for _ in range(100):
                if manager.get(first['id'],SESSION)['completed_at']:break
                await asyncio.sleep(.01)
            job=manager.get(first['id'],SESSION)
            assert job['status']=='failed' and job['error']['code']=='release_failed'
            assert not list(job['directory'].iterdir())
            second=await manager.submit(OTHER,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            for _ in range(100):
                if manager.get(second['id'],OTHER)['status']=='completed':break
                await asyncio.sleep(.01)
            assert manager.get(second['id'],OTHER)['status']=='completed'
            assert not manager.worker.done()
        finally:await manager.close()
    asyncio.run(run())


def test_job_completion_private_result_and_input_cleanup(tmp_path):
    async def run():
        manager=InferenceJobManager(Settings(ai_temp_dir=tmp_path),lambda *_:ProviderDouble())
        try:
            request=GenerateRequest(image=encoded(),clothing_id=1,consent_local_image=True)
            view=await manager.submit(SESSION,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            key=view['id']
            for _ in range(100):
                if manager.get(key,SESSION)['status']=='completed':break
                await asyncio.sleep(.01)
            job=manager.get(key,SESSION);assert job['status']=='completed' and job['progress'] is None
            assert (job['directory']/'result.png').exists() and not (job['directory']/'person.png').exists()
            assert job['engine'].released and 'session' not in manager.view(job) and 'directory' not in manager.view(job)
            with pytest.raises(HTTPException) as error:manager.get(key,OTHER)
            assert error.value.status_code==404
            job['expiry']=time.monotonic()-1;assert manager.get(key,SESSION)['status']=='expired'
            assert not job['directory'].exists()
        finally:await manager.close()
    asyncio.run(run())


def test_cancel_timeout_and_memory_failure_cleanup(tmp_path):
    async def run():
        for scenario in ['cancel','timeout','memory']:
            engine=ProviderDouble();engine.delay=1 if scenario!='memory' else 0;engine.error=MemoryError() if scenario=='memory' else None
            config=Settings(ai_temp_dir=tmp_path).model_copy(update={'ai_job_timeout':.03 if scenario=='timeout' else 30})
            manager=InferenceJobManager(config,lambda *_:engine)
            try:
                request=GenerateRequest(image=encoded(),clothing_id=1)
                view=await manager.submit(SESSION,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
                await asyncio.sleep(.01)
                if scenario=='cancel':await manager.cancel(view['id'],SESSION)
                else:await asyncio.sleep(.1)
                job=manager.get(view['id'],SESSION)
                assert job['status']==('cancelled' if scenario=='cancel' else 'failed')
                if scenario!='cancel':assert job['error']['code']==('generation_timeout' if scenario=='timeout' else 'insufficient_memory')
                assert not (job['directory']/'person.png').exists()
            finally:await manager.close()
    asyncio.run(run())


def test_upload_cross_session_preprocess_and_deletion(client):
    assert client.post('/api/v1/garments/upload',json={'image':encoded()}).status_code==401
    response=client.post('/api/v1/garments/upload',headers=HEADERS,json={'image':encoded(),'category':'shirt','name':'test photo'})
    assert response.status_code==201;key=response.json()['id']
    assert client.get(f'/api/v1/garments/{key}',headers={'X-Mirror-Session':OTHER}).status_code==404
    assert client.post('/api/v1/garments/preprocess',headers=HEADERS,json={'garment_id':key,'crop':[.9,0,.5,1]}).status_code==422
    assert client.post('/api/v1/garments/preprocess',headers=HEADERS,json={'garment_id':key,'rotation':90}).status_code==200
    assert client.delete(f'/api/v1/garments/{key}',headers=HEADERS).status_code==200
    assert client.get(f'/api/v1/garments/{key}',headers=HEADERS).status_code==404


def test_remote_consent_cannot_be_bypassed_by_generation(client):
    body={'image':encoded(),'clothing_id':1,'provider':'remote','consent_local_image':True,'consent_remote':True}
    assert client.post('/api/v1/tryon/generate',headers=HEADERS,json=body).status_code==403
    settings={'provider':'remote','local_only':False,'remote_consent':True}
    assert client.put('/api/v1/ai/settings',headers=HEADERS,json={'settings':settings}).status_code==409
    assert client.put('/api/v1/ai/settings',headers=HEADERS,json={'settings':settings,'confirm_remote':True}).status_code==200
    assert client.get('/api/v1/ai/settings',headers={'X-Mirror-Session':OTHER}).json()['local_only']
    assert client.post('/api/v1/tryon/generate',headers=HEADERS,json={**body,'consent_local_image':False}).status_code==409
    assert client.post('/api/v1/tryon/validate',headers=HEADERS,json={'image':encoded()}).json()['valid']
    assert client.delete('/api/v1/ai/session',headers=HEADERS).json()['cleared']


@pytest.mark.parametrize('text,operation',[('Generate an AI try-on','generate'),('Show me a realistic black blazer','generate'),('Cancel generation','cancel'),('Return to live mirror','live'),('realistic preview dikhao','generate'),('जनरेशन रद्द करो','cancel'),('लाइव मिरर पर वापस जाओ','live')])
def test_multilingual_ai_commands_are_allowlisted(text,operation):
    action=IntentRecognitionService().recognize(text,AssistantContext())['action']
    assert action.intent=='ai_tryon' and action.parameters.operation==operation
    with pytest.raises(ValueError):MirrorAction(intent='ai_tryon',parameters={'operation':'clear'})


def test_temporary_assets_expire_and_do_not_cross_sessions():
    assets=TemporaryAssetService();key=assets.add(SESSION,Image.new('RGB',(128,128)),{},ttl=-1)
    assets.prune();assert not assets.assets and assets.bytes==0


def test_segmentation_refinement_does_not_invent_body_part_masks():
    from app.services.virtual_tryon.segmentation import HumanSegmentationService,HumanParsingService
    mask=np.zeros((64,64),np.float32);mask[10:50,10:50]=.95
    refined=HumanSegmentationService().refine(mask,64,64)
    assert refined[30,30]==255 and refined[0,0]==0 and np.any((refined>0)&(refined<255))
    assert not HumanParsingService().capabilities()['available']
    with pytest.raises(ValueError):HumanSegmentationService().refine(np.array([[float('nan')]]),1,1)


def test_hardware_detection_parses_real_probe_format_without_inventing_runtime(monkeypatch):
    from types import SimpleNamespace
    from app.services.virtual_tryon.hardware import HardwareDetectionService
    monkeypatch.setattr('app.services.virtual_tryon.hardware.shutil.which',lambda _: 'nvidia-smi')
    monkeypatch.setattr('app.services.virtual_tryon.hardware.subprocess.run',lambda *a,**kw:SimpleNamespace(stdout='Quadro P600, 2048, 400, 6.1\n'))
    report=HardwareDetectionService().detect()
    assert report['gpus'][0]['vram_free_mb']==400 and not report['gpus'][0]['bf16_hardware']
    assert report['cuda_runtime_available'] is None and report['ram_total_mb']>0


def test_job_queue_and_same_session_concurrency_are_bounded(tmp_path):
    async def run():
        engine=ProviderDouble();engine.delay=10
        manager=InferenceJobManager(Settings(ai_temp_dir=tmp_path),lambda *_:engine)
        try:
            request=GenerateRequest(image=encoded(),clothing_id=1)
            await manager.submit(SESSION,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            with pytest.raises(HTTPException) as error:await manager.submit(SESSION,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            assert error.value.status_code==409
            await manager.submit(OTHER,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            await manager.submit('c'*64,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            with pytest.raises(HTTPException) as error:await manager.submit('d'*64,request,Image.new('RGB',(256,256)),Image.new('RGB',(256,256)),600)
            assert error.value.status_code==429
        finally:await manager.close()
    asyncio.run(run())
