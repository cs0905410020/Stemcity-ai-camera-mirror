"""Optional authenticated evaluation worker. Use HTTPS reverse proxy for non-loopback hosts.
Run from backend with its small web environment; ai_python points to isolated model venv.
"""
import asyncio
import base64
import secrets
import sys
import tempfile
from pathlib import Path
from typing import Literal
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fastapi import FastAPI,Header,HTTPException
from pydantic import BaseModel,ConfigDict,Field
from app.core.config import settings
from app.services.virtual_tryon.providers import LocalAITryOnProvider
from app.services.virtual_tryon.images import decode_image,png
from app.core.worker_guard import WorkerRequestGuard

app=FastAPI(title='STEMCity optional FASHN evaluation worker')
app.add_middleware(WorkerRequestGuard,key=settings.ai_remote_key)
semaphore=asyncio.Semaphore(1)


class Options(BaseModel):
    model_config=ConfigDict(extra='ignore')
    quality:Literal['fast','balanced','high']='balanced'
    seed:int=Field(default=42,ge=0,le=4294967295)


class Request(BaseModel):
    model_config=ConfigDict(extra='forbid')
    person_image:str=Field(max_length=8_000_000)
    garment_image:str=Field(max_length=8_000_000)
    options:Options


@app.post('/generate')
async def generate(body:Request,authorization:str=Header(default='')):
    if not settings.ai_remote_key or not secrets.compare_digest(authorization,'Bearer '+settings.ai_remote_key):raise HTTPException(401,'Worker authentication required')
    try:await asyncio.wait_for(semaphore.acquire(),.1)
    except TimeoutError:raise HTTPException(429,'Worker is busy')
    engine=LocalAITryOnProvider(settings)
    try:
        availability=await asyncio.to_thread(engine.check_availability)
        if not availability['available']:raise HTTPException(503,availability['reason'])
        person=await asyncio.to_thread(decode_image,body.person_image);garment=await asyncio.to_thread(decode_image,body.garment_image)
        with tempfile.TemporaryDirectory(prefix='mirror-evaluation-') as directory:
            try:
                async with asyncio.timeout(settings.ai_job_timeout):image=await engine.generate(person,garment,body.options.model_dump(),directory,lambda _:None)
                return {'image':base64.b64encode(png(image)).decode(),'model':'fashn-vton-1.5','label':'AI visualization'}
            finally:await engine.release()
    finally:semaphore.release()
