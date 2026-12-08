from datetime import datetime,timezone,timedelta
from fastapi import APIRouter,Depends,HTTPException,Query
from pydantic import BaseModel,Field,ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database.base import get_db
from app.models.entities import PresentationSession,PresentationSettings,PresentationPracticePlan,PresentationFeedback
from app.schemas.presentation import PracticeSettings,SessionEnd,Goal,default_goals,InterviewStart,InterviewAnswer,Identifier,GeneratedQuestions
from app.services.presentation.sessions import sessions
from app.services.presentation.interview import interviews
from app.services.assistant.providers import LLMProviderService
from app.api.routes.assistant import preferences

router=APIRouter(prefix='/api/v1/presentation',tags=['presentation coach'])


@router.post('/session/start',status_code=201)
def start(body:PracticeSettings):return sessions.create(body)


@router.post('/session/{key}/pause')
def pause(key:str):return sessions.transition(key,'paused')


@router.post('/session/{key}/resume')
def resume(key:str):return sessions.transition(key,'running')


@router.post('/session/{key}/end')
def end(key:str,body:SessionEnd,db:Session=Depends(get_db)):return sessions.end(key,body,db)


@router.get('/sessions')
def list_sessions():return [sessions.public(value) for value in sessions.sessions.values()]


@router.get('/session/{key}/report')
def report(key:str,db:Session=Depends(get_db)):return sessions.report(key,db)


@router.get('/session/{key}')
def get_session(key:str,db:Session=Depends(get_db)):
    if key in sessions.sessions:return sessions.public(sessions.get(key))
    return sessions.report(key,db)


@router.delete('/session/{key}')
def delete_session(key:str,confirm:bool=False,db:Session=Depends(get_db)):
    row=db.scalar(select(PresentationSession).where(PresentationSession.public_id==key))
    if row and not confirm:raise HTTPException(409,detail='Confirm permanent report deletion')
    if row:
        for feedback in db.scalars(select(PresentationFeedback).where(PresentationFeedback.session_id==row.id)):db.delete(feedback)
        db.delete(row);db.commit()
    sessions.sessions.pop(key,None);return {'deleted':key}


def stored_history(db:Session,days:int|None,category:str|None,start:datetime|None,end:datetime|None):
    query=select(PresentationSession).where(PresentationSession.public_id.is_not(None))
    if days:query=query.where(PresentationSession.started_at>=datetime.now(timezone.utc)-timedelta(days=days))
    if category:query=query.where(PresentationSession.session_type==category)
    if start:query=query.where(PresentationSession.started_at>=start)
    if end:query=query.where(PresentationSession.started_at<end)
    return [row.summary for row in db.scalars(query.order_by(PresentationSession.started_at.desc()).limit(100))]


@router.get('/history')
def history(days:int|None=Query(default=None,ge=1,le=3650),category:str|None=Query(default=None,max_length=60),start:datetime|None=None,end:datetime|None=None,db:Session=Depends(get_db)):
    reports=stored_history(db,days,category,start,end)
    return {'reports':reports,'total_sessions':len(reports),'total_duration':sum(r['actual_duration'] for r in reports),'limit':100,'notice':'Only explicitly persisted reports; filters use UTC timestamps.'}


@router.get('/trends')
def trends(category:str=Query(max_length=60),db:Session=Depends(get_db)):
    reports=stored_history(db,None,category,None,None)
    return {'category':category,'series':[{'id':r['id'],'date':r['started_at'],'exercise':r['exercise'],'metrics':r['metrics'],'goals':r['goals']} for r in reports],'notice':'Compare the same exercise, target ranges and metric methods; unavailable values stay null.'}


class SettingsWrite(BaseModel):
    model_config=ConfigDict(extra='forbid')
    settings:PracticeSettings
    confirm_history:bool=False
    confirm_transcripts:bool=False


@router.get('/settings')
def settings(db:Session=Depends(get_db)):
    row=db.get(PresentationSettings,1);return row.values if row else PracticeSettings().model_dump()


@router.put('/settings')
def put_settings(body:SettingsWrite,db:Session=Depends(get_db)):
    if body.settings.history and not body.confirm_history or body.settings.transcripts and not body.confirm_transcripts:raise HTTPException(409,detail='Confirm optional history/transcript persistence')
    row=db.get(PresentationSettings,1)
    if not row:row=PresentationSettings(id=1);db.add(row)
    row.values=body.settings.model_dump();db.commit();return row.values


@router.get('/goals')
def goals(db:Session=Depends(get_db)):return settings(db).get('goals',[g.model_dump() for g in default_goals()])


@router.put('/goals')
def put_goals(body:list[Goal],db:Session=Depends(get_db)):
    if not 1<=len(body)<=5 or len({g.metric for g in body})!=len(body):raise HTTPException(422,detail='Use 1–5 unique goals')
    values=settings(db);values['goals']=[g.model_dump() for g in body];row=db.get(PresentationSettings,1)
    if not row:row=PresentationSettings(id=1);db.add(row)
    row.values=values;db.commit();return values['goals']


@router.post('/interview/start')
async def interview_start(body:InterviewStart,db:Session=Depends(get_db)):
    view=interviews.start(body)
    if body.use_llm:
        pref=preferences(db)
        if pref.llm_provider!='none' and (pref.llm_provider!='external' or pref.external_processing_consent and not pref.local_only and body.allow_external):
            try:
                import json,re
                text=await LLMProviderService().reply('Return only JSON: {"questions":[{"text":"question","star_relevant":false}]}. Generate '+str(body.questions)+' concise interview questions. Mark STAR relevant only for behavioral past-example questions.',{'purpose':'interview-questions','role':body.role,'experience':body.experience,'industry':body.industry,'difficulty':body.difficulty,'category':body.category},pref.llm_provider)
                parsed=GeneratedQuestions.model_validate(json.loads(text))
                session=interviews.get(view['id']);session['questions']=[{'text':q.text,'star_relevant':q.star_relevant and bool(re.search(r'time|when|example|experience|challenge',q.text,re.I)),'follow_up':False} for q in parsed.questions[:body.questions]];session['provider']=pref.llm_provider
            except Exception:
                interviews.get(view['id'])['provider']='local question bank (optional provider unavailable or invalid response)'
        else:interviews.get(view['id'])['provider']='local question bank (no consented optional provider selected)'
    return interviews.view(view['id'])


@router.post('/interview/answer')
def answer(body:InterviewAnswer):return interviews.answer(body)


@router.post('/interview/next-question')
def next_question(body:Identifier):return interviews.next(body.session_id)


@router.post('/interview/end')
def interview_end(body:Identifier):
    interview=interviews.get(body.session_id);interview['status']='completed';return interviews.view(body.session_id)


class PlanRequest(BaseModel):
    model_config=ConfigDict(extra='forbid')
    report_id:str=Field(max_length=64)
    persist:bool=False


@router.post('/practice-plan')
def plan(body:PlanRequest,db:Session=Depends(get_db)):
    source=sessions.report(body.report_id,db);focus=source['improvements'][:2]
    exercises=['Camera-facing gaze','Self Introduction','Speaking pace and pauses','Posture and deliberate gestures','Mock interview']
    value={'name':'Five-day practice plan','source_report':source['id'],'focus':focus,'days':[{'day':i+1,'exercise':exercise,'duration':120,'completed':False} for i,exercise in enumerate(exercises)],'weekly_goal':'Complete five short exercises against your selected targets.','notice':'Based on the referenced report and your goals; no predicted future performance.'}
    if body.persist:
        if not source['settings']['history']:raise HTTPException(409,detail='Enable history storage before persisting a plan')
        row=PresentationPracticePlan(values=value);db.add(row);db.commit();db.refresh(row);value['id']=row.id
    return value


@router.get('/practice-plans')
def plans(db:Session=Depends(get_db)):return [{'id':row.id,**row.values} for row in db.scalars(select(PresentationPracticePlan).order_by(PresentationPracticePlan.id.desc()).limit(30))]


class PlanProgress(BaseModel):
    model_config=ConfigDict(extra='forbid')
    completed_days:list[int]=Field(max_length=5)


@router.put('/practice-plan/{key}')
def progress(key:int,body:PlanProgress,db:Session=Depends(get_db)):
    row=db.get(PresentationPracticePlan,key)
    if not row:raise HTTPException(404,detail='Plan unavailable')
    if any(day not in range(1,6) for day in body.completed_days):raise HTTPException(422,detail='Unknown plan day')
    value={**row.values};value['days']=[{**day,'completed':day['day'] in body.completed_days} for day in value['days']];row.values=value;db.commit();return {'id':key,**value}


@router.delete('/practice-plan/{key}')
def delete_plan(key:int,confirm:bool=False,db:Session=Depends(get_db)):
    if not confirm:raise HTTPException(409,detail='Confirm permanent plan deletion')
    row=db.get(PresentationPracticePlan,key)
    if row:db.delete(row);db.commit()
    return {'deleted':key}


class AnalysisRequest(BaseModel):
    model_config=ConfigDict(extra='forbid')
    transcript:str=Field(min_length=1,max_length=16000)
    reviewed:bool=False
    allow_external:bool=False


@router.post('/session/{key}/analyze')
async def analyze(key:str,body:AnalysisRequest,db:Session=Depends(get_db)):
    report=sessions.report(key,db);pref=preferences(db)
    if not body.reviewed:raise HTTPException(409,detail='Review the transcript before content feedback')
    if len(body.transcript.split())<20:return {'available':False,'reason':'At least 20 reviewed words are needed for content feedback'}
    if pref.llm_provider=='none':return {'available':False,'reason':'No optional content LLM is selected. Interview structure feedback and measured delivery reports remain available.'}
    if pref.llm_provider=='external' and (pref.local_only or not pref.external_processing_consent or not body.allow_external):raise HTTPException(403,detail='External processing is not consented')
    response=await LLMProviderService().reply('Review organization, supporting examples and conclusion of this practice response. Do not assess the person or invent facts. Response: '+body.transcript,{'topic':report['topic'],'practice':report['session_type'],'purpose':'presentation-content-feedback'},pref.llm_provider)
    return {'available':True,'provider':pref.llm_provider,'feedback':response,'limitation':'Provider advice on reviewed text, not a measured clarity/grammar score. Not automatically persisted.'}
