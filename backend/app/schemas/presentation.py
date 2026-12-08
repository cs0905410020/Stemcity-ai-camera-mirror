from typing import Literal
from pydantic import BaseModel,ConfigDict,Field,model_validator

CATEGORIES=['Job Interview','Public Speaking','Business Presentation','Classroom Teaching','Sales Presentation','Product Demonstration','Group Discussion','Debate Practice','Self Introduction','Custom Practice']
METRICS={'tracking_seconds','gaze_percent','gaze_away_count','gaze_bout_seconds','gaze_stability','shoulder_aligned_percent','head_aligned_percent','torso_aligned_percent','body_movement_count','hand_visible_percent','hand_movement_count','gesture_seconds','gesture_range','words','wpm','pace_variation','filler_count','filler_per100','repeated_words','sentence_length','pause_count','pause_seconds','volume_dbfs','volume_variation','pitch_hz','pitch_range_hz','clipping_percent','noise_dbfs','speaking_seconds','silence_seconds','content_structure','shoulder_tilt','head_roll','head_yaw','head_pitch','neck_offset','torso_tilt','forward_proxy','body_stability','hand_above_shoulders_percent','wrist_direction_changes'}


class Goal(BaseModel):
    model_config=ConfigDict(extra='forbid')
    metric:Literal['gaze_percent','shoulder_aligned_percent','wpm','filler_per100','content_structure']
    minimum:float=Field(ge=0,le=1000,allow_inf_nan=False)
    maximum:float=Field(ge=0,le=1000,allow_inf_nan=False)
    weight:float=Field(ge=0,le=100)
    enabled:bool=True
    @model_validator(mode='after')
    def bounds(self):
        if self.maximum<self.minimum:raise ValueError('Maximum must be at least minimum')
        return self


def default_goals():
    return [Goal(metric=m,minimum=lo,maximum=hi,weight=w) for m,lo,hi,w in [('gaze_percent',50,85,25),('shoulder_aligned_percent',70,100,20),('wpm',100,160,20),('filler_per100',0,5,20),('content_structure',70,100,15)]]


class PracticeSettings(BaseModel):
    model_config=ConfigDict(extra='forbid')
    category:str=Field(default='Public Speaking',max_length=60)
    exercise:Literal['Camera-facing gaze','Moving target','Focus point','Interview gaze','Public speaking','Custom duration']='Public speaking'
    topic:str=Field(default='',max_length=500)
    duration:int=Field(default=60,ge=10,le=3600)
    preparation:int=Field(default=0,ge=0,le=300)
    difficulty:Literal['gentle','standard','challenging']='standard'
    coaching_mode:Literal['live','silent','guided']='live'
    language:Literal['en','hi','auto']='en'
    gaze:bool=True
    posture:bool=True
    gestures:bool=False
    hands:bool=False
    speech:bool=False
    scoring:bool=False
    history:bool=False
    transcripts:bool=False
    audio_guidance:bool=False
    goals:list[Goal]=Field(default_factory=default_goals,min_length=1,max_length=5)
    @model_validator(mode='after')
    def valid(self):
        if self.category not in CATEGORIES:raise ValueError('Unknown practice category')
        if len({g.metric for g in self.goals})!=len(self.goals):raise ValueError('Duplicate goals')
        if self.transcripts and not self.history:raise ValueError('Transcript storage requires history consent')
        return self


class Metric(BaseModel):
    model_config=ConfigDict(extra='forbid')
    value:float|None=Field(default=None,allow_inf_nan=False,ge=-10000,le=1_000_000)
    unit:str=Field(default='',max_length=30)
    valid_seconds:float=Field(default=0,ge=0,le=3600,allow_inf_nan=False)
    samples:int=Field(default=0,ge=0,le=250000)
    confidence:float|None=Field(default=None,ge=0,le=1,allow_inf_nan=False)
    source:str=Field(default='unavailable',max_length=120)


class SessionEnd(BaseModel):
    model_config=ConfigDict(extra='forbid')
    interview_id:str|None=Field(default=None,max_length=64)
    actual_duration:float=Field(ge=0,le=3600,allow_inf_nan=False)
    metrics:dict[str,Metric]=Field(default_factory=dict,max_length=64)
    directions:dict[str,float]=Field(default_factory=dict,max_length=6)
    transcript:str|None=Field(default=None,max_length=16000)
    transcript_reviewed:bool=False
    trends:list[dict[str,float|None]]=Field(default_factory=list,max_length=120)
    @model_validator(mode='after')
    def valid(self):
        if set(self.metrics)-METRICS:raise ValueError('Unknown metric')
        if any(m.valid_seconds>self.actual_duration+.5 for m in self.metrics.values()):raise ValueError('Metric coverage exceeds active session duration')
        if set(self.directions)-{'camera','left','right','up','down','unavailable'}:raise ValueError('Unknown gaze direction')
        if any(not 0<=v<=3600 for v in self.directions.values()):raise ValueError('Invalid gaze duration')
        if sum(self.directions.values())>self.actual_duration+.5:raise ValueError('Gaze distribution exceeds session duration')
        for point in self.trends:
            if set(point)-{'second','gaze','posture','wpm','volume','hands'}:raise ValueError('Only aggregate trend values are accepted')
            import math
            if any(v is not None and (not math.isfinite(v) or abs(v)>10000) for v in point.values()):raise ValueError('Invalid trend')
        return self


class InterviewStart(BaseModel):
    model_config=ConfigDict(extra='forbid')
    category:Literal['General HR','Technical','Management','Sales','Teacher','Student','Leadership','Custom role']='General HR'
    role:str=Field(default='',max_length=120)
    experience:str=Field(default='',max_length=120)
    industry:str=Field(default='',max_length=120)
    difficulty:Literal['gentle','standard','challenging']='standard'
    questions:int=Field(default=3,ge=1,le=10)
    use_llm:bool=False
    allow_external:bool=False


class GeneratedQuestion(BaseModel):
    model_config=ConfigDict(extra='forbid')
    text:str=Field(min_length=8,max_length=400)
    star_relevant:bool=False


class GeneratedQuestions(BaseModel):
    model_config=ConfigDict(extra='forbid')
    questions:list[GeneratedQuestion]=Field(min_length=1,max_length=10)


class InterviewAnswer(BaseModel):
    model_config=ConfigDict(extra='forbid')
    session_id:str=Field(max_length=64)
    question_index:int=Field(ge=0,le=20)
    text:str=Field(default='',max_length=4000)
    duration:float=Field(ge=0,le=3600,allow_inf_nan=False)
    skipped:bool=False


class Identifier(BaseModel):
    model_config=ConfigDict(extra='forbid')
    session_id:str=Field(max_length=64)
