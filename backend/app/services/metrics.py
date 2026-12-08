import threading
import time
import psutil


class ProcessMetrics:
    """Measured backend-process statistics. First CPU interval is unavailable."""
    def __init__(self):
        self.process=psutil.Process()
        self.previous=None
        self.previous_system=None
        self.lock=threading.Lock()

    def sample(self):
        with self.lock:
            now=time.monotonic()
            times=self.process.cpu_times()
            cpu_time=times.user+times.system
            percent=None
            if self.previous and now-self.previous[0]>.1:
                percent=max(0,100*(cpu_time-self.previous[1])/(now-self.previous[0]))
            if self.previous is None or now-self.previous[0]>.1:
                self.previous=(now,cpu_time)
            system_times=psutil.cpu_times()
            total=sum(system_times)
            idle=system_times.idle+getattr(system_times,'iowait',0)
            system_percent=None
            if self.previous_system and total>self.previous_system[0]:
                system_percent=max(0,min(100,100*(1-(idle-self.previous_system[1])/(total-self.previous_system[0]))))
            self.previous_system=(total,idle)
            memory=psutil.virtual_memory()
            return {'sampled_at':time.time(),'backend_cpu_percent':None if percent is None else round(percent,2),
                    'backend_memory_mb':round(self.process.memory_info().rss/1024**2,2),
                    'system_cpu_percent':None if system_percent is None else round(system_percent,2),
                    'system_memory_percent':memory.percent,'system_memory_used_mb':round((memory.total-memory.available)/1024**2,2),
                    'cpu_scope':'backend process, 100% equals one logical CPU','memory_scope':'backend RSS; browser memory excluded'}
