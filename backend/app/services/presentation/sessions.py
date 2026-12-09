import time
import uuid
from collections import OrderedDict
from datetime import datetime,timezone
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import PresentationSession
from app.schemas.presentation import PracticeSettings,SessionEnd
from .reports import ReportGenerationService


class PresentationSessionService:
    """Bounded ephemeral sessions. Only an explicit history setting writes reports."""
    def __init__(self):self.sessions=OrderedDict()
    def create(self,settings:PracticeSettings)->dict:
        now=time.monotonic()
        for key,value in list(self.sessions.items()):
            if now-value['updated']>7200:self.sessions.pop(key)
        if len(self.sessions)>=100:raise HTTPException(429,detail='Session memory limit; end/delete sessions first')
        key=str(uuid.uuid4());session={'id':key,'settings':settings.model_dump(),'status':'running','started_at':datetime.now(timezone.utc).isoformat(),'completed_at':None,'clock':now,'elapsed':0.,'updated':now,'report':None,'questions':[]}
        self.sessions[key]=session;return self.public(session)
    def public(self,session):return {k:v for k,v in session.items() if k not in ['clock','updated','report']}
    def get(self,key:str)->dict:
        session=self.sessions.get(key)
        if not session:raise HTTPException(404,detail='Session unavailable or expired')
        return session
    def transition(self,key:str,status:str)->dict:
        session=self.get(key);now=time.monotonic()
        expected='running' if status=='paused' else 'paused'
        if session['status']!=expected:raise HTTPException(409,detail=f'Cannot {status} a {session["status"]} session')
        if status=='paused':session['elapsed']+=now-session['clock']
        session.update(status=status,clock=now,updated=now);return self.public(session)
    def end(self,key:str,data:SessionEnd,db:Session)->dict:
        session=self.get(key)
        if session['status']=='completed':raise HTTPException(409,detail='Session is already complete')
        elapsed=session['elapsed']+(time.monotonic()-session['clock'] if session['status']=='running' else 0)
        if data.actual_duration>elapsed+3:raise HTTPException(422,detail='Reported active duration exceeds elapsed server time')
        if data.interview_id:
            from .interview import interviews
            session['questions']=interviews.get(data.interview_id)['answers']
        completed={**session,'status':'completed','completed_at':datetime.now(timezone.utc).isoformat(),'updated':time.monotonic()}
        report=ReportGenerationService().generate(completed,data)
        if session['settings']['history']:
            report['persisted']=True
            stored={**report,'questions':[{**q,'response_text':q.get('response_text') if session['settings']['transcripts'] else None} for q in report['questions']]}
            try:
                db.add(PresentationSession(public_id=key,session_type=report['session_type'],started_at=datetime.fromisoformat(report['started_at']),completed_at=datetime.fromisoformat(report['completed_at']),summary=stored));db.commit()
            except Exception:
                db.rollback()
                raise
        session.update(completed,report=report)
        return report
    def report(self,key:str,db:Session)->dict:
        current=self.sessions.get(key)
        if current and current['report']:return current['report']
        row=db.scalar(select(PresentationSession).where(PresentationSession.public_id==key))
        if row:return row.summary
        raise HTTPException(404,detail='No completed report available')


sessions=PresentationSessionService()
