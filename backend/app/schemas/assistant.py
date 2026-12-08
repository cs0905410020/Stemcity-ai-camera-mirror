import json
import re
from pathlib import Path
from typing import Literal
from pydantic import BaseModel,ConfigDict,Field,model_validator
from app.schemas.clothing import GarmentConfiguration
from app.schemas.assets import OverlayConfiguration

REGISTRY=json.loads((Path(__file__).resolve().parents[3]/'shared/api-contracts/commands.json').read_text(encoding='utf-8'))
COMMANDS={item['intent']:item for item in REGISTRY['commands']}


class Parameters(BaseModel):
    model_config=ConfigDict(extra='forbid',strict=True)
    category:Literal['shirt','t-shirt','blazer','jacket']|None=None
    color:str|None=Field(default=None,max_length=40,pattern=r'^[a-zA-Z #0-9]+$')
    pattern:Literal['Solid','Stripes','Checks','Dotted','Printed']|None=None
    direction:Literal['next','previous']|None=None
    slot:Literal['clothing','hair','beard','moustache','eyewear','accessories','headwear','earrings','necklace','tie','bowtie','hairband']|None=None
    name:str|None=Field(default=None,max_length=80)
    width:float|None=Field(default=None,ge=.7,le=1.4,allow_inf_nan=False)
    reset:bool|None=None
    darker:bool|None=None
    index:int|None=Field(default=None,ge=1,le=20)
    mode:Literal['mirror','tryon','grooming','eyewear','compare','side','grid','slider','live']|None=None
    swap:bool|None=None
    favorites:bool|None=None
    occasion:Literal['Casual','Office','Business meeting','Interview','Presentation','Party','Wedding','Formal event','Everyday wear']|None=None
    question:str|None=Field(default=None,max_length=500)
    alternate:bool|None=None
    enabled:bool|None=None
    operation:Literal['stop','mute','repeat','end','clear','start','pause','resume','report','pace','fillers','history','plan','next','question','open','scroll','slower','faster','generate','regenerate','cancel','download','original','live','enhanced','compare']|None=None
    practice:Literal['gaze','presentation']|None=None
    duration:int|None=Field(default=None,ge=10,le=3600)
    metric:str|None=Field(default=None,max_length=40)


class MirrorAction(BaseModel):
    model_config=ConfigDict(extra='forbid')
    intent:str
    parameters:Parameters=Field(default_factory=Parameters)
    @model_validator(mode='after')
    def allowlisted(self):
        spec=COMMANDS.get(self.intent)
        if not spec:raise ValueError('Unknown mirror action')
        supplied=set(self.parameters.model_dump(exclude_none=True))
        if not set(spec['required']).issubset(supplied) or supplied-set(spec['required']+spec['optional']):raise ValueError('Invalid action parameters')
        if self.intent=='assistant_control' and self.parameters.operation not in ['stop','mute','repeat','end','clear']:raise ValueError('Invalid assistant operation')
        if self.intent=='ai_tryon' and self.parameters.operation not in ['generate','regenerate','cancel','download','original','live','enhanced','compare']:raise ValueError('Invalid AI preview operation')
        if self.intent=='practice_control' and self.parameters.operation not in ['start','pause','resume','stop','end','report','pace','fillers','history','plan']:raise ValueError('Invalid practice operation')
        if self.intent=='interview_control' and self.parameters.operation not in ['start','next','question']:raise ValueError('Invalid interview operation')
        if self.intent=='teleprompter_control' and self.parameters.operation not in ['open','scroll','slower','faster','pause','resume']:raise ValueError('Invalid teleprompter operation')
        if self.intent=='navigate' and self.parameters.mode not in ['mirror','tryon','grooming','eyewear','compare']:raise ValueError('Invalid navigation mode')
        if self.intent=='compare_looks' and self.parameters.mode and self.parameters.mode not in ['side','grid','slider','live']:raise ValueError('Invalid comparison mode')
        if self.parameters.color and self.parameters.color.lower() not in [color.lower() for color in REGISTRY['colors']] and not re.fullmatch(r'#[0-9a-fA-F]{6}',self.parameters.color):raise ValueError('Unsupported color')
        return self


class LookConfiguration(BaseModel):
    model_config=ConfigDict(extra='forbid')
    clothing:GarmentConfiguration|None=None
    base_clothing:GarmentConfiguration|None=None
    overlays:list[OverlayConfiguration]=Field(default_factory=list,max_length=10)


class AssistantContext(BaseModel):
    model_config=ConfigDict(extra='forbid')
    mode:str=Field(default='mirror',max_length=30)
    look:LookConfiguration=Field(default_factory=LookConfiguration)
    occasion:str=Field(default='Casual',max_length=40)
    preferences:str=Field(default='',max_length=500)
    last_action:MirrorAction|None=None
    pending:MirrorAction|None=None
    look_count:int=Field(default=0,ge=0,le=20)
    language:Literal['en','hi','auto']='en'


class ChatRequest(BaseModel):
    model_config=ConfigDict(extra='forbid')
    message:str=Field(min_length=1,max_length=1000)
    session_id:str|None=Field(default=None,pattern=r'^[a-zA-Z0-9-]{1,64}$')
    context:AssistantContext=Field(default_factory=AssistantContext)


class AssistantSettingsSchema(BaseModel):
    model_config=ConfigDict(extra='forbid')
    language:Literal['en','hi','auto']='en'
    stt_provider:Literal['browser','whisper','text']='text'
    tts_provider:Literal['browser','local','none']='browser'
    llm_provider:Literal['none','ollama','external']='none'
    voice:str=Field(default='',max_length=200)
    speed:float=Field(default=1,ge=.5,le=2)
    volume:float=Field(default=.8,ge=0,le=1)
    wake_phrase_enabled:Literal[False]=False
    local_only:bool=True
    external_processing_consent:bool=False
    persist_history:bool=False
    @model_validator(mode='after')
    def privacy(self):
        if self.local_only and self.llm_provider=='external':raise ValueError('External LLM is incompatible with local-only mode')
        if not self.local_only and not self.external_processing_consent:raise ValueError('External processing requires explicit consent')
        return self


class SettingsUpdate(BaseModel):
    settings:AssistantSettingsSchema
    confirm_external_processing:bool=False
    confirm_history_storage:bool=False
