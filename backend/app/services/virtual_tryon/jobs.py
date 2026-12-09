import asyncio
import logging
import secrets
import shutil
import tempfile
import time
from datetime import datetime,timezone,timedelta
from pathlib import Path
from PIL import Image
from .images import fail,png,ImageQualityService
from .providers import provider

TERMINAL={'completed','failed','cancelled','expired'}
def now():return datetime.now(timezone.utc).isoformat()


class TemporaryAssetService:
    def __init__(self):self.assets={};self.bytes=0
    def add(self,session,image,metadata,ttl=600):
        data=png(image)
        if len(self.assets)>=30 or self.bytes+len(data)>80_000_000:fail('storage_full','Temporary garment limit reached; delete garments first',429)
        key=secrets.token_hex(16);self.assets[key]={'session':session,'image':data,'metadata':metadata,'expires':time.monotonic()+ttl};self.bytes+=len(data);return key
    def get(self,key,session):
        value=self.assets.get(key)
        if not value or not secrets.compare_digest(value['session'],session) or value['expires']<time.monotonic():fail('not_found','Temporary asset unavailable or expired',404)
        return value
    def remove(self,key,session):
        value=self.get(key,session);self.bytes-=len(value['image']);del self.assets[key]
    def prune(self):
        for key,value in list(self.assets.items()):
            if value['expires']<time.monotonic():self.bytes-=len(value['image']);del self.assets[key]


class InferenceJobManager:
    """Single model process, bounded waiting queue; default media retention is temporary."""
    def __init__(self,config,provider_factory=provider):
        self.config=config;self.factory=provider_factory;self.jobs={};self.tasks={};self.worker=None;self.cleaner=None;self.queue=None;self.assets=TemporaryAssetService();self.preferences={};self.rates={};self.closed=False
    def start(self):
        if self.worker is None:
            root=self.config.ai_temp_dir.resolve()
            if root.exists():
                for directory in root.glob('job-*'):
                    if directory.parent==root and directory.is_dir() and not directory.is_symlink() and time.time()-directory.stat().st_mtime>1800:shutil.rmtree(directory)
            self.closed=False;self.queue=asyncio.Queue(maxsize=2);self.worker=asyncio.create_task(self.run());self.cleaner=asyncio.create_task(self.cleanup())
    def get(self,key,session):
        value=self.jobs.get(key)
        if not value or not secrets.compare_digest(value['session'],session):fail('not_found','Generation job unavailable',404)
        if value['expiry']<time.monotonic():self.expire(value)
        return value
    def view(self,value):return {k:v for k,v in value.items() if k in ['id','status','provider','model','created_at','started_at','completed_at','processing_duration','progress','error','expires_at','timings','configuration']}
    async def submit(self,session,request,person,garment,retention):
        self.start();self.prune()
        if self.queue.full() or len(self.jobs)>=20:fail('queue_full','Generation queue is full; retry after another job completes',429)
        recent=[t for t in self.rates.get(session,[]) if time.monotonic()-t<60]
        if len(recent)>=3:fail('rate_limit','At most three generation requests per minute per session',429)
        if sum(j['session']==session and j['status'] not in TERMINAL for j in self.jobs.values())>=1:fail('job_active','Cancel or complete your current job first',409)
        selected=self.factory(request.provider,self.config);selected.validate_inputs(request.category);available=await asyncio.to_thread(selected.check_availability)
        if not available['available']:fail('provider_unavailable',available['reason'],503)
        if self.queue.full() or len(self.jobs)>=20:fail('queue_full','Generation queue became full; retry later',429)
        if any(j['session']==session and j['status'] not in TERMINAL for j in self.jobs.values()):fail('job_active','A generation is already active for this session',409)
        self.rates[session]=recent+[time.monotonic()]
        root=self.config.ai_temp_dir.resolve();root.mkdir(parents=True,exist_ok=True)
        directory=Path(tempfile.mkdtemp(prefix='job-',dir=root));directory.chmod(0o700)
        try:(directory/'person.png').write_bytes(png(person));(directory/'garment.png').write_bytes(png(garment))
        except Exception:shutil.rmtree(directory);raise
        key=secrets.token_hex(16);value={'id':key,'session':session,'status':'queued','provider':request.provider,'model':selected.model,'created_at':now(),'started_at':None,'completed_at':None,'processing_duration':None,'progress':None,'error':None,'expiry':time.monotonic()+retention,'expires_at':(datetime.now(timezone.utc)+timedelta(seconds=retention)).isoformat(),'timings':{},'configuration':{'category':request.category,'quality':request.quality,'seed':request.seed,'clothing_id':request.clothing_id,'garment_id':request.garment_id},'directory':directory,'engine':selected,'cancelled':False}
        self.jobs[key]=value;self.queue.put_nowait(key);return self.view(value)
    async def run(self):
        while True:
            key=await self.queue.get();job=self.jobs.get(key)
            if not job or job['status'] in TERMINAL:continue
            if job['expiry']<time.monotonic():
                self.expire(job);self.clear_directory(job);continue
            task=asyncio.create_task(self.execute(job));self.tasks[key]=task
            try:await task
            except asyncio.CancelledError:
                if self.closed:raise
            finally:self.tasks.pop(key,None)
    async def execute(self,job):
        started=time.monotonic();engine=job['engine'];directory=job['directory'];success=False;job.update(status='preparing',started_at=now())
        def state(value):
            if job['status'] not in TERMINAL:job['status']=value
        try:
            async with asyncio.timeout(self.config.ai_job_timeout):
                with Image.open(directory/'person.png') as image:person=image.copy()
                with Image.open(directory/'garment.png') as image:garment=image.copy()
                await engine.initialize();person,garment=await engine.preprocess(person,garment)
                job['timings']['preparation_ms']=round((time.monotonic()-started)*1000,2)
                inference=time.monotonic();result=await engine.generate(person,garment,job['configuration'],directory,state)
                job['timings']['provider_ms']=round((time.monotonic()-inference)*1000,2);state('finalizing')
                if job['cancelled']:raise asyncio.CancelledError
                if not isinstance(result,Image.Image) or min(result.size)<128 or max(result.size)>4096:fail('invalid_result','Provider output is not a supported image',502)
                output=png(result)
                if len(output)>12_000_000:fail('invalid_result','Output exceeds image size limit',502)
                (directory/'result.png').write_bytes(output);success=True
        except TimeoutError:job.update(status='failed',error={'code':'generation_timeout','message':'Generation exceeded the configured timeout; local worker stopped'})
        except asyncio.CancelledError:job.update(status='cancelled');raise
        except MemoryError:job.update(status='failed',error={'code':'insufficient_memory','message':'Insufficient memory; return to Live preview'})
        except Exception as error:
            detail=getattr(error,'detail',None);job.update(status='failed',error=detail if isinstance(detail,dict) else {'code':'generation_failed','message':'Provider failed; check configuration, installed model and connectivity'})
        finally:
            try:
                await asyncio.shield(engine.release())
            except Exception:
                logging.getLogger(__name__).exception('Provider resource release failed')
                success=False
                job.update(status='failed',error={'code':'release_failed','message':'Provider cleanup failed; generation was discarded'})
            job['completed_at']=now();job['processing_duration']=round(time.monotonic()-started,3)
            if job.get('expired'):job['status']='expired'
            if directory.exists():
                for path in directory.iterdir():
                    if path.name!='result.png' or not success or job['cancelled'] or job.get('expired'):path.unlink(missing_ok=True)
            if success and not job['cancelled'] and not job.get('expired'):job['status']='completed'
    async def cancel(self,key,session):
        job=self.get(key,session)
        if job['status'] not in TERMINAL:
            job['cancelled']=True;job['status']='cancelled';job['completed_at']=now()
        if key in self.tasks:
            self.tasks[key].cancel()
            await asyncio.gather(self.tasks[key],return_exceptions=True)
        elif job['status']!='completed':self.clear_directory(job)
        return self.view(job)
    def clear_directory(self,job):
        directory=job['directory'];root=self.config.ai_temp_dir.resolve()
        if directory.parent==root and directory.name.startswith('job-') and directory.exists() and not directory.is_symlink():shutil.rmtree(directory)
    def expire(self,job):
        job['expired']=True
        if job['status'] not in TERMINAL:
            job['cancelled']=True
            if job['id'] in self.tasks:self.tasks[job['id']].cancel()
        else:self.clear_directory(job)
        job['status']='expired'
    def prune(self):
        self.assets.prune()
        for key,job in list(self.jobs.items()):
            if job['expiry']<time.monotonic():
                self.expire(job)
                if key not in self.tasks:self.clear_directory(job);del self.jobs[key]
        for session,values in list(self.rates.items()):
            if not any(time.monotonic()-t<60 for t in values):self.rates.pop(session,None)
    async def cleanup(self):
        while True:await asyncio.sleep(15);self.prune()
    async def delete(self,key,session):
        await self.cancel(key,session);job=self.get(key,session);self.clear_directory(job);del self.jobs[key]
    async def close(self):
        self.closed=True
        for task in [self.worker,self.cleaner]:
            if task:task.cancel()
        await asyncio.gather(*[t for t in [self.worker,self.cleaner,*self.tasks.values()] if t],return_exceptions=True)
        for job in self.jobs.values():self.clear_directory(job)
        self.jobs.clear();self.assets=TemporaryAssetService();self.preferences.clear();self.rates.clear();self.worker=None;self.cleaner=None
