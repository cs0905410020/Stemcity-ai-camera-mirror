import asyncio
import base64
import io
import re
import secrets
import hashlib
import json
import time
from fastapi import APIRouter,Depends,Header,Response
from sqlalchemy import select
from sqlalchemy.orm import Session
from PIL import Image
from app.core.config import settings
from app.database.base import get_db
from app.models.entities import ClothingItem,GarmentSizeChart
from app.schemas.ai import ImageInput,GarmentUpload,PreprocessRequest,GenerateRequest,JobView,AISettings,SettingsWrite
from app.services.virtual_tryon.hardware import hardware
from app.services.virtual_tryon.registry import MODELS
from app.services.virtual_tryon.providers import provider,LandmarkTryOnProvider,EnhancedWarpingProvider
from app.services.virtual_tryon.images import decode_image,png,fail,ImageQualityService,GarmentPreprocessingService
from app.services.virtual_tryon.jobs import InferenceJobManager
from pathlib import Path

router=APIRouter(prefix='/api/v1',tags=['AI try-on'])
manager=InferenceJobManager(settings)


def private_preferences(session):return AISettings.model_validate(manager.preferences.get(session,{'retention_seconds':settings.ai_retention_seconds}))


def session_key(response:Response,x_mirror_session:str=Header(default=''))->str:
    response.headers['Cache-Control']='no-store';response.headers['X-Content-Type-Options']='nosniff'
    if not re.fullmatch(r'[a-f0-9]{64}',x_mirror_session):fail('session_required','A valid private mirror session token is required',401)
    return x_mirror_session


@router.get('/ai/hardware')
async def get_hardware():return await asyncio.to_thread(lambda:{**hardware.detect(),'isolated_ai_runtime':hardware.runtime(settings.ai_python)})


@router.get('/ai/providers')
async def providers():
    return await asyncio.to_thread(lambda:[{'id':p.name,'model':p.model,'remote':p.remote,**p.check_availability(),'capabilities':p.get_capabilities() if p.name in ['local','remote'] else {'single_garment':True}} for p in [LandmarkTryOnProvider(),EnhancedWarpingProvider(),*[provider(name,settings) for name in ['local','remote','fashn']]]])


@router.get('/ai/models')
def models():return MODELS


@router.get('/ai/models/{key}/capabilities')
def model(key:str):
    value=next((m for m in MODELS if m['id']==key),None)
    if not value:fail('not_found','Model is not registered',404)
    return value


@router.get('/ai/settings',response_model=AISettings)
async def get_settings(session:str=Depends(session_key)):
    manager.start();return private_preferences(session)


@router.put('/ai/settings',response_model=AISettings)
async def put_settings(body:SettingsWrite,session:str=Depends(session_key)):
    if body.settings.remote_consent and not body.confirm_remote:fail('consent_required','Confirm this session may send person/garment images to the selected remote provider',409)
    if len(manager.preferences)>=100 and session not in manager.preferences:fail('session_limit','Too many active privacy settings sessions',429)
    manager.preferences[session]=body.settings.model_dump();return body.settings


@router.post('/tryon/validate')
async def validate(body:ImageInput,session:str=Depends(session_key)):
    return await asyncio.to_thread(lambda:ImageQualityService().assess(decode_image(body.image)))


def garment_view(key,value):return {'id':key,**value['metadata'],'preview':'data:image/png;base64,'+base64.b64encode(value['image']).decode(),'temporary':True}


@router.post('/garments/upload',status_code=201)
async def upload(body:GarmentUpload,session:str=Depends(session_key)):
    manager.start();manager.prune()
    image=await asyncio.to_thread(decode_image,body.image)
    processed,metadata=await asyncio.to_thread(GarmentPreprocessingService().process,image)
    metadata.update(name=body.name,category=body.category)
    key=manager.assets.add(session,processed,metadata,private_preferences(session).retention_seconds);return garment_view(key,manager.assets.get(key,session))


@router.post('/garments/preprocess')
async def preprocess(body:PreprocessRequest,session:str=Depends(session_key)):
    value=manager.assets.get(body.garment_id,session)
    cache_key=hashlib.sha256(value['image']+json.dumps(body.model_dump(exclude={'garment_id'}),sort_keys=True).encode()).hexdigest()
    for key,cached in manager.assets.assets.items():
        if cached['session']==session and cached['expires']>time.monotonic() and cached['metadata'].get('cache_key')==cache_key:return garment_view(key,cached)
    with Image.open(io.BytesIO(value['image'])) as original:image=original.copy()
    try:processed,metadata=await asyncio.to_thread(GarmentPreprocessingService().process,image,body.remove_background,body.rotation,body.crop)
    except Exception as error:
        if hasattr(error,'status_code'):raise
        fail('preprocessing_failed','Foreground estimation failed; use a clean transparent garment or disable background removal')
    metadata.update(name=value['metadata']['name'],category=value['metadata']['category'],cache_key=cache_key)
    key=manager.assets.add(session,processed,metadata,private_preferences(session).retention_seconds);return garment_view(key,manager.assets.get(key,session))


@router.get('/garments/{key}')
def get_garment(key:str,session:str=Depends(session_key)):return garment_view(key,manager.assets.get(key,session))


@router.delete('/garments/{key}')
def delete_garment(key:str,session:str=Depends(session_key)):
    manager.assets.remove(key,session);return {'deleted':key}


def catalogue_image(item):
    root=(Path(__file__).resolve().parents[3]/'assets').resolve()
    path=(root/item.asset_path.removeprefix('/assets/')).resolve()
    if root not in path.parents or not path.is_file() or path.suffix not in ['.png','.webp','.jpg','.jpeg']:fail('invalid_garment','Catalogue garment image is unavailable')
    with Image.open(path) as image:return image.copy().convert('RGBA')


@router.post('/tryon/generate',response_model=JobView,status_code=202)
async def generate(body:GenerateRequest,session:str=Depends(session_key),db:Session=Depends(get_db)):
    if not body.consent_local_image:fail('consent_required','Confirm capture of this still frame for temporary processing',409)
    prefs=private_preferences(session)
    if body.provider!='local' and (prefs.local_only or not prefs.remote_consent or prefs.provider!=body.provider or not body.consent_remote):fail('remote_consent_required','Remote images require explicit per-session settings and per-generation consent',403)
    person=await asyncio.to_thread(decode_image,body.image)
    quality=await asyncio.to_thread(ImageQualityService().assess,person)
    if not quality['valid']:fail('invalid_image','Use at least 256 pixels on each side')
    if quality['warnings'] and not body.override_warnings:fail('quality_warnings','Review image quality warnings before overriding non-critical warnings',409)
    if body.clothing_id:
        item=db.get(ClothingItem,body.clothing_id)
        if not item or not item.active:fail('unsupported_garment','Catalogue item is unavailable',404)
        if body.category!=item.category:fail('unsupported_garment','Category does not match selected catalogue garment')
        garment=await asyncio.to_thread(catalogue_image,item)
    else:
        value=manager.assets.get(body.garment_id,session)
        if body.category!=value['metadata']['category']:fail('unsupported_garment','Category does not match uploaded garment')
        with Image.open(io.BytesIO(value['image'])) as image:garment=image.copy()
    # Alpha composites onto white while preserving garment RGB; never recolor source person.
    background=Image.new('RGBA',garment.size,'white');background.alpha_composite(garment.convert('RGBA'));garment=background.convert('RGB')
    return await manager.submit(session,body,person,garment,prefs.retention_seconds)


@router.get('/tryon/jobs/{key}',response_model=JobView)
def job(key:str,session:str=Depends(session_key)):return manager.view(manager.get(key,session))


@router.post('/tryon/jobs/{key}/cancel',response_model=JobView)
async def cancel(key:str,session:str=Depends(session_key)):return await manager.cancel(key,session)


@router.get('/tryon/jobs/{key}/result')
def result(key:str,session:str=Depends(session_key)):
    value=manager.get(key,session)
    if value['status']!='completed':fail('result_unavailable','Generation has not completed or has expired',409)
    return Response((value['directory']/'result.png').read_bytes(),media_type='image/png',headers={'Cache-Control':'no-store','Content-Disposition':'inline; filename="stemcity-ai-visualization.png"','X-Content-Type-Options':'nosniff'})


@router.delete('/tryon/jobs/{key}')
async def delete(key:str,session:str=Depends(session_key)):
    await manager.delete(key,session);return {'deleted':key}


@router.delete('/ai/session')
async def clear_session(session:str=Depends(session_key)):
    for key,value in list(manager.jobs.items()):
        if value['session']==session:await manager.delete(key,session)
    for key,value in list(manager.assets.assets.items()):
        if value['session']==session:manager.assets.remove(key,session)
    manager.preferences.pop(session,None);return {'cleared':True}


@router.get('/clothing/{key}/size-chart')
def size_chart(key:int,db:Session=Depends(get_db)):
    item=db.get(ClothingItem,key)
    if not item:fail('not_found','Garment unavailable',404)
    return {'clothing_id':key,'sizes':[{'label':row.size_label,'unit':row.measurement_unit,'measurements':row.measurements} for row in db.scalars(select(GarmentSizeChart).where(GarmentSizeChart.clothing_item_id==key))],'notice':'No manufacturer chart is invented. Visual scale presets do not establish physical fit.'}
