import math
from types import SimpleNamespace as Point
import numpy as np
import pytest
from pydantic import ValidationError
from test_api import client
from app.services.presentation.measurements import GazeEstimationService,PostureAnalysisService,GestureAnalysisService
from app.services.presentation.head import HeadOrientationService
from app.services.presentation.reports import PracticeScoreService,ReportGenerationService
from app.services.presentation.sessions import sessions
from app.schemas.presentation import PracticeSettings,SessionEnd,Metric
from unittest.mock import Mock
from app.services.presentation.sessions import PresentationSessionService


def test_database_failure_allows_report_retry():
    service=PresentationSessionService()
    key=service.create(PracticeSettings(history=True))['id']
    db=Mock();db.commit.side_effect=RuntimeError('simulated database outage')
    with pytest.raises(RuntimeError):service.end(key,SessionEnd(actual_duration=0),db)
    assert service.get(key)['status']=='running' and service.get(key)['report'] is None
    db.rollback.assert_called_once()
    db.commit.side_effect=None
    result=service.end(key,SessionEnd(actual_duration=0),db)
    assert result['persisted'] and service.get(key)['status']=='completed'


def face():
    points=[Point(x=.5,y=.5,z=0,visibility=None) for _ in range(478)]
    for a,b,top,bottom,iris,x in [(33,133,159,145,468,.3),(362,263,386,374,473,.6)]:
        for i,px,py in [(a,x,.4),(b,x+.1,.4),(top,x+.05,.38),(bottom,x+.05,.42),(iris,x+.05,.4)]:points[i]=Point(x=px,y=py,z=0,visibility=None)
    return points


def pose():
    points=[Point(x=.5,y=.5,z=0,visibility=1) for _ in range(33)]
    for i,x,y in [(0,.5,.1),(11,.3,.3),(12,.7,.3),(23,.35,.8),(24,.65,.8),(15,.2,.5),(16,.8,.5)]:points[i]=Point(x=x,y=y,z=0,visibility=1)
    return points


def test_eye_geometry_and_missing_visibility_confidence():
    service=GazeEstimationService();head={'yaw':0,'pitch':0,'roll':0}
    result=service.measure(face(),head,640,480)
    assert result['available'] and abs(result['horizontal'])<1e-8 and abs(result['vertical'])<1e-8
    assert not service.measure([],head,640,480)['available']
    assert not service.measure(face(),{**head,'yaw':60},640,480)['available']
    blink=face();blink[145].y=blink[159].y
    assert not service.measure(blink,head,640,480)['available']
    occluded=face();occluded[468].x=1.1
    assert not service.measure(occluded,head,640,480)['available']


def test_head_orientation_and_invalid_matrix():
    matrix=np.eye(4);angle=math.radians(20);matrix[0,0]=matrix[1,1]=math.cos(angle);matrix[1,0]=math.sin(angle);matrix[0,1]=-math.sin(angle)
    assert HeadOrientationService().measure(matrix)['roll']==pytest.approx(20)
    matrix[0,0]=np.nan;assert HeadOrientationService().measure(matrix) is None


def test_posture_geometry_and_tracking_loss():
    service=PostureAnalysisService();points=pose();result=service.measure(points,640,480)
    assert result['available'] and result['shoulder_tilt']==0 and result['torso_tilt']==0
    points[11].y=.4;assert service.measure(points,640,480)['shoulder_tilt']>0
    points[12].visibility=.1;assert not service.measure(points,640,480)['available']
    assert not service.measure([],640,480)['available']
    assert GestureAnalysisService().measure(pose(),[])['visible_wrists']==2
    assert not GestureAnalysisService().measure([],[])['available']


def test_scores_exclude_unavailable_categories_and_insufficient_coverage():
    settings=PracticeSettings(scoring=True)
    result=PracticeScoreService().calculate(settings,SessionEnd(actual_duration=10))
    assert result['overall'] is None
    data=SessionEnd(actual_duration=10,metrics={'gaze_percent':Metric(value=70,unit='%',valid_seconds=9,samples=30,confidence=.8),'wpm':Metric(value=130,valid_seconds=1,samples=4)})
    result=PracticeScoreService().calculate(settings,data)
    assert result['overall']==100
    assert next(c for c in result['categories'] if c['metric']=='gaze_percent')['effective_weight']==1
    assert next(c for c in result['categories'] if c['metric']=='wpm')['score'] is None
    assert PracticeScoreService().calculate(PracticeSettings(),data)['overall'] is None
    low_coverage=SessionEnd(actual_duration=60,metrics={'gaze_percent':Metric(value=10,valid_seconds=6,samples=30,confidence=.8)})
    report=ReportGenerationService().generate({'id':'coverage-test','settings':settings.model_dump(),'started_at':'2026-12-08T00:00:00Z','completed_at':'2026-12-08T00:01:00Z'},low_coverage)
    assert not any('gaze_percent' in action for action in report['improvements'])


def test_strict_aggregate_validation_and_privacy():
    for value in [{'actual_duration':10,'metrics':{'personality':{'value':80}}},{'actual_duration':10,'metrics':{'gaze_percent':{'value':70,'valid_seconds':20}}},{'actual_duration':10,'directions':{'camera':9,'unavailable':5}},{'actual_duration':10,'trends':[{'face_image':.5}]},{'actual_duration':10,'metrics':{'wpm':{'value':float('nan')}}}]:
        with pytest.raises(ValidationError):SessionEnd.model_validate(value)
    with pytest.raises(ValidationError):PracticeSettings(transcripts=True,history=False)


def test_session_lifecycle_report_and_ephemeral_default(client):
    response=client.post('/api/v1/presentation/session/start',json={'gaze':False,'duration':30});assert response.status_code==201
    key=response.json()['id'];sessions.get(key)['clock']-=10
    assert client.post(f'/api/v1/presentation/session/{key}/pause').status_code==200
    assert client.post(f'/api/v1/presentation/session/{key}/pause').status_code==409
    assert client.post(f'/api/v1/presentation/session/{key}/resume').status_code==200
    body={'actual_duration':10,'metrics':{},'directions':{'unavailable':10}}
    result=client.post(f'/api/v1/presentation/session/{key}/end',json=body);assert result.status_code==200
    report=result.json();assert report['score']['overall'] is None and report['metrics']=={} and not report['persisted']
    assert client.get(f'/api/v1/presentation/session/{key}/report').status_code==200
    assert client.get('/api/v1/presentation/history').json()['total_sessions']==0
    assert client.post(f'/api/v1/presentation/session/{key}/end',json=body).status_code==409
    assert client.delete(f'/api/v1/presentation/session/{key}').status_code==200


def test_opt_in_history_filters_and_deletion(client):
    key=client.post('/api/v1/presentation/session/start',json={'gaze':False,'history':True,'topic':'Test topic'}).json()['id'];sessions.get(key)['clock']-=10
    report=client.post(f'/api/v1/presentation/session/{key}/end',json={'actual_duration':10,'transcript':'private text must be omitted','metrics':{}}).json()
    assert report['persisted'] and report['transcript'] is None
    assert client.get('/api/v1/presentation/history?category=Public%20Speaking').json()['total_sessions']==1
    assert client.get('/api/v1/presentation/history?category=Job%20Interview').json()['total_sessions']==0
    assert client.get('/api/v1/presentation/trends?category=Public%20Speaking').json()['series'][0]['id']==key
    assert client.delete(f'/api/v1/presentation/session/{key}').status_code==409
    assert client.delete(f'/api/v1/presentation/session/{key}?confirm=true').status_code==200
    assert client.get('/api/v1/presentation/history').json()['reports']==[]


def test_preferences_goals_and_plan_require_explicit_history(client):
    assert not client.get('/api/v1/presentation/settings').json()['history']
    assert client.put('/api/v1/presentation/settings',json={'settings':{'history':True}}).status_code==409
    assert client.put('/api/v1/presentation/settings',json={'settings':{'history':True},'confirm_history':True}).status_code==200
    goals=[{'metric':'wpm','minimum':90,'maximum':150,'weight':100,'enabled':True}]
    assert client.put('/api/v1/presentation/goals',json=goals).json()==goals
    assert client.put('/api/v1/presentation/goals',json=[{**goals[0],'minimum':200}]).status_code==422
    key=client.post('/api/v1/presentation/session/start',json={'gaze':False}).json()['id']
    client.post(f'/api/v1/presentation/session/{key}/end',json={'actual_duration':0})
    assert client.post('/api/v1/presentation/practice-plan',json={'report_id':key}).json()['days'][0]['completed'] is False
    assert client.post('/api/v1/presentation/practice-plan',json={'report_id':key,'persist':True}).status_code==409
    assert client.post(f'/api/v1/presentation/session/{key}/analyze',json={'transcript':'hello','reviewed':False}).status_code==409


def test_interview_question_flow_star_and_skip(client):
    value=client.post('/api/v1/presentation/interview/start',json={'category':'General HR','questions':2}).json();key=value['id']
    assert value['question'] and not value['question']['star_relevant']
    assert client.post('/api/v1/presentation/interview/next-question',json={'session_id':key}).status_code==409
    answer={'session_id':key,'question_index':0,'text':'I build reliable software and enjoy explaining technical work.','duration':10}
    result=client.post('/api/v1/presentation/interview/answer',json=answer).json()
    assert not result['answer']['feedback']['star_relevant'] and result['answer']['feedback']['star_cues']==[]
    assert client.post('/api/v1/presentation/interview/answer',json=answer).status_code==409
    value=client.post('/api/v1/presentation/interview/next-question',json={'session_id':key}).json();assert value['question']['star_relevant']
    result=client.post('/api/v1/presentation/interview/answer',json={**answer,'question_index':1,'text':'When our team had a task, I implemented a result that reduced waiting.'}).json()
    assert result['answer']['feedback']['star_relevant'] and 'Result' in result['answer']['feedback']['star_cues']
    assert client.post('/api/v1/presentation/interview/end',json={'session_id':key}).json()['status']=='completed'


def test_optional_question_provider_validates_output_and_falls_back(client,monkeypatch):
    from unittest.mock import AsyncMock
    from app.services.assistant.providers import LLMProviderService
    pref=client.get('/api/v1/assistant/settings').json();pref['llm_provider']='ollama'
    assert client.put('/api/v1/assistant/settings',json={'settings':pref}).status_code==200
    mocked=AsyncMock(return_value='{"questions":[{"text":"Explain a design trade-off for this role.","star_relevant":false}]}')
    monkeypatch.setattr(LLMProviderService,'reply',mocked)
    value=client.post('/api/v1/presentation/interview/start',json={'use_llm':True,'questions':1,'role':'Developer'}).json()
    assert value['provider']=='ollama' and value['question']['star_relevant'] is False
    mocked.return_value='{"execute":"arbitrary code"}'
    fallback=client.post('/api/v1/presentation/interview/start',json={'use_llm':True,'questions':1}).json()
    assert fallback['provider'].startswith('local question bank')
    assert fallback['question'] is not None


def test_end_with_unknown_interview_is_recoverable_and_does_not_store_raw_answers(client):
    key=client.post('/api/v1/presentation/session/start',json={'gaze':False}).json()['id']
    assert client.post(f'/api/v1/presentation/session/{key}/end',json={'actual_duration':0,'interview_id':'missing'}).status_code==404
    assert sessions.get(key)['status']=='running'
    interview=client.post('/api/v1/presentation/interview/start',json={}).json()
    client.post('/api/v1/presentation/interview/answer',json={'session_id':interview['id'],'question_index':0,'text':'A private typed answer.','duration':2})
    report=client.post(f'/api/v1/presentation/session/{key}/end',json={'actual_duration':0,'interview_id':interview['id']}).json()
    assert report['questions'][0]['response_text'] is None
