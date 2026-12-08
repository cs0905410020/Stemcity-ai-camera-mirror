import asyncio
import importlib.util
from fastapi import APIRouter,Depends,HTTPException,Request,Response
from pydantic import BaseModel,Field
from sqlalchemy.orm import Session
from app.database.base import get_db
from app.models.entities import AssistantSettings,AssistantSession
from app.schemas.assistant import ChatRequest,MirrorAction,AssistantContext,AssistantSettingsSchema,SettingsUpdate
from app.services.assistant.intent import IntentRecognitionService
from app.services.assistant.recommendation import OutfitRecommendationService
from app.services.assistant.providers import LLMProviderService,speech_recognition,speech_synthesis,speech_lock
from app.services.assistant.conversation import conversations
from app.core.config import settings

router=APIRouter(prefix='/api/v1/assistant',tags=['assistant'])


def preferences(db):
    row=db.get(AssistantSettings,1)
    return AssistantSettingsSchema.model_validate(row.values) if row else AssistantSettingsSchema()


@router.get('/providers')
def providers():
    return {'stt':{'text':True,'browser':'browser capability and explicit consent required','whisper':settings.whisper_enabled and importlib.util.find_spec('faster_whisper') is not None},'tts':{'browser':'local voices preferred','local':settings.local_tts_enabled and importlib.util.find_spec('pyttsx3') is not None},'llm':{'none':True,'ollama':True,'external':bool(settings.external_llm_base_url and settings.external_llm_api_key)},'wake_phrase':False,'notice':'Browser speech recognition may send audio to its vendor unless on-device recognition is supported. No camera image is sent to assistant providers.'}


@router.get('/settings',response_model=AssistantSettingsSchema)
def read_settings(db:Session=Depends(get_db)):return preferences(db)


@router.put('/settings',response_model=AssistantSettingsSchema)
def update_settings(body:SettingsUpdate,db:Session=Depends(get_db)):
    previous=preferences(db)
    if body.settings.external_processing_consent and not previous.external_processing_consent and not body.confirm_external_processing:raise HTTPException(409,detail='Confirm external audio/text processing first')
    if body.settings.persist_history and not previous.persist_history and not body.confirm_history_storage:raise HTTPException(409,detail='Confirm transcript storage first')
    row=db.get(AssistantSettings,1)
    if not row:row=AssistantSettings(id=1);db.add(row)
    row.values=body.settings.model_dump();db.commit();return body.settings


@router.post('/command')
def command(action:MirrorAction):
    # This API validates a proposal. Browser-owned camera/UI operations execute only
    # through its allowlisted executor, which confirms the actual result.
    return {'action':action,'status':'validated_not_executed','reply':'Awaiting execution in the mirror browser.'}


@router.post('/recommend')
def recommend(context:AssistantContext,db:Session=Depends(get_db)):return OutfitRecommendationService(db).recommend(context)


@router.post('/chat')
async def chat(body:ChatRequest,db:Session=Depends(get_db)):
    parsed=IntentRecognitionService().recognize(body.message,body.context)
    pref=preferences(db)
    reply=parsed.get('reply') or 'I found a mirror command. The browser must confirm its execution.'
    if parsed.get('action') is None and pref.llm_provider!='none' and not parsed.get('pending'):
        if pref.llm_provider=='external' and (pref.local_only or not pref.external_processing_consent):raise HTTPException(403,detail='External processing is not consented')
        try:reply=await LLMProviderService().reply(body.message,{'occasion':body.context.occasion,'preferences':body.context.preferences,'look':body.context.look.model_dump()},pref.llm_provider,conversations.history(body.session_id))
        except HTTPException:raise
        except Exception:reply='The optional language model is unavailable. Local mirror commands still work.'
    session_id,history=conversations.append(body.session_id,body.message,reply)
    if pref.persist_history:
        row=db.get(AssistantSession,session_id)
        if not row:row=AssistantSession(id=session_id);db.add(row)
        row.messages=history;db.commit()
    return {**parsed,'reply':reply,'session_id':session_id,'execution':'not_executed'}


@router.delete('/sessions/{session_id}')
def clear_session(session_id:str,confirm:bool=False,db:Session=Depends(get_db)):
    row=db.get(AssistantSession,session_id)
    if row and not confirm:raise HTTPException(409,detail='Confirm permanent history deletion')
    if row:db.delete(row);db.commit()
    conversations.clear(session_id);return {'cleared':True}


class SynthesisRequest(BaseModel):
    text:str=Field(min_length=1,max_length=1000)


if settings.whisper_enabled:
    @router.post('/transcribe')
    async def transcribe(request:Request,language:str='auto'):
        if language not in ['en','hi','auto']:raise HTTPException(422,detail='Unsupported language')
        data=await request.body()
        if len(data)>3_000_000:raise HTTPException(413,detail='Audio too large')
        async with speech_lock:
            text=await asyncio.to_thread(speech_recognition.transcribe,data,language)
        return {'text':text,'provider':'local-whisper'}

if settings.local_tts_enabled:
    @router.post('/synthesize')
    async def synthesize(body:SynthesisRequest):
        async with speech_lock:
            data=await asyncio.to_thread(speech_synthesis.synthesize,body.text)
        return Response(data,media_type='audio/wav')
