import json
import time
from collections import OrderedDict,deque


class RequestLimits:
    def __init__(self,app,allowed_origins):self.app=app;self.origins=allowed_origins;self.requests=OrderedDict()
    async def __call__(self,scope,receive,send):
        if scope['type']!='http' or scope['method'] not in ['POST','PUT','PATCH','DELETE'] or not scope['path'].startswith('/api/v1/'):
            return await self.app(scope,receive,send)
        async def reject(status,message):
            data=json.dumps({'detail':message}).encode();await send({'type':'http.response.start','status':status,'headers':[(b'content-type',b'application/json')]});await send({'type':'http.response.body','body':data})
        headers=dict(scope['headers']);origin=headers.get(b'origin',b'').decode()
        if origin and origin not in self.origins:return await reject(403,'Origin is not allowed')
        key=(scope.get('client') or ('local',0))[0];now=time.monotonic();queue=self.requests.pop(key,deque())
        while queue and now-queue[0]>60:queue.popleft()
        if len(queue)>=120:return await reject(429,'Too many write requests; retry in a minute')
        queue.append(now);self.requests[key]=queue
        while len(self.requests)>1024:self.requests.popitem(last=False)
        limit=3_000_000 if scope['path'].endswith('/transcribe') else 64_000
        if scope['path'].startswith('/api/v1/presentation/session/') and scope['path'].endswith('/end'):limit=128_000
        if scope['path'] in ['/api/v1/tryon/generate','/api/v1/tryon/validate','/api/v1/garments/upload']:limit=8_200_000
        body=bytearray()
        while True:
            message=await receive()
            if message['type']=='http.disconnect':return
            body.extend(message.get('body',b''))
            if len(body)>limit:return await reject(413,'Request size limit exceeded')
            if not message.get('more_body'):break
        delivered=False
        async def bounded_receive():
            nonlocal delivered
            if not delivered:delivered=True;return {'type':'http.request','body':bytes(body),'more_body':False}
            return await receive()
        await self.app(scope,bounded_receive,send)
