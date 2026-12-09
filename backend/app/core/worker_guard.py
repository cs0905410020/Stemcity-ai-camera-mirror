"""Authenticate optional worker requests before reading bounded image JSON."""
import secrets
import json


class WorkerRequestGuard:
    def __init__(self,app,key:str):self.app=app;self.key=key
    async def __call__(self,scope,receive,send):
        if scope['type']!='http':return await self.app(scope,receive,send)
        async def reject(status,message):
            body=json.dumps({'detail':message}).encode();await send({'type':'http.response.start','status':status,'headers':[(b'content-type',b'application/json')]});await send({'type':'http.response.body','body':body})
        headers=dict(scope['headers']);authorization=headers.get(b'authorization',b'')
        if not self.key or not secrets.compare_digest(authorization,('Bearer '+self.key).encode()):return await reject(401,'Worker authentication required')
        body=bytearray()
        while True:
            message=await receive()
            if message['type']=='http.disconnect':return
            body.extend(message.get('body',b''))
            if len(body)>16_200_000:return await reject(413,'Worker image payload limit exceeded')
            if not message.get('more_body'):break
        delivered=False
        async def bounded_receive():
            nonlocal delivered
            if not delivered:delivered=True;return {'type':'http.request','body':bytes(body),'more_body':False}
            return await receive()
        await self.app(scope,bounded_receive,send)
