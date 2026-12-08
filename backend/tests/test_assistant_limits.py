import asyncio
import io
import wave
import pytest
from fastapi import HTTPException
from app.core.request_limits import RequestLimits
from app.services.assistant.providers import SpeechRecognitionService
from app.services.assistant.conversation import ConversationContextService


def test_bounded_requests_origin_and_rate():
    async def exercise():
        async def app(scope,receive,send):
            request=await receive()
            assert len(request['body'])<=64000
            await send({'type':'http.response.start','status':200,'headers':[]})
            await send({'type':'http.response.body','body':b'{}'})
        middleware=RequestLimits(app,['http://localhost:4091'])
        async def call(body=b'{}',origin='http://localhost:4091',address='test'):
            messages=[]
            async def receive():return {'type':'http.request','body':body,'more_body':False}
            async def send(message):messages.append(message)
            await middleware({'type':'http','method':'POST','path':'/api/v1/assistant/chat','headers':[(b'origin',origin.encode())],'client':(address,1)},receive,send)
            return messages[0]['status']
        assert await call(origin='https://evil.example')==403
        assert await call(b'x'*64001)==413
        for _ in range(120):assert await call(address='rate')==200
        assert await call(address='rate')==429
    asyncio.run(exercise())


def test_speech_rejects_invalid_audio_without_loading_model():
    service=SpeechRecognitionService()
    for data in [b'not audio',b'RIFF']:
        with pytest.raises(HTTPException) as error:service.transcribe(data,'en')
        assert error.value.status_code==422
    output=io.BytesIO()
    with wave.open(output,'wb') as wav:
        wav.setnchannels(2);wav.setsampwidth(2);wav.setframerate(16000);wav.writeframes(b'\0'*40)
    with pytest.raises(HTTPException):service.transcribe(output.getvalue(),'en')
    assert service.model is None


def test_conversation_session_is_bounded_and_can_be_cleared():
    service=ConversationContextService()
    key=None
    for _ in range(20):key,history=service.append(key,'hello','reply')
    assert len(history)==24 and len(service.history(key))==24
    service.clear(key)
    assert service.history(key)==[]
