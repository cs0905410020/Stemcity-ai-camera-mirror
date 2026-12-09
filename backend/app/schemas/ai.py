from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

Category=Literal['shirt','t-shirt','blazer','jacket','sweater','hoodie','kurta','tops']


class StrictModel(BaseModel):
    model_config=ConfigDict(extra='forbid')


class AISettings(StrictModel):
    provider:Literal['local','remote','fashn']='local'
    local_only:bool=True
    remote_consent:bool=False
    quality:Literal['fast','balanced','high']='balanced'
    seed:int=Field(default=42,ge=0,le=4294967295)
    retention_seconds:int=Field(default=600,ge=60,le=1800)
    @model_validator(mode='after')
    def privacy(self):
        if self.provider!='local' and (self.local_only or not self.remote_consent):raise ValueError('Remote image processing needs explicit consent and local-only disabled')
        return self


class SettingsWrite(StrictModel):
    settings:AISettings
    confirm_remote:bool=False


class ImageInput(StrictModel):
    image:str=Field(min_length=30,max_length=8_000_000)


class GarmentUpload(ImageInput):
    name:str=Field(default='Uploaded garment',min_length=1,max_length=120)
    category:Category='shirt'


class PreprocessRequest(StrictModel):
    garment_id:str=Field(pattern=r'^[a-f0-9]{32}$')
    remove_background:bool=False
    rotation:Literal[0,90,180,270]=0
    crop:tuple[float,float,float,float]|None=None
    @model_validator(mode='after')
    def bounds(self):
        if self.crop:
            x,y,w,h=self.crop
            if not all(0<=v<=1 for v in self.crop) or w<=0 or h<=0 or x+w>1 or y+h>1:raise ValueError('Crop must be a nonempty normalized rectangle')
        return self


class GenerateRequest(ImageInput):
    provider:Literal['local','remote','fashn']='local'
    clothing_id:int|None=Field(default=None,gt=0)
    garment_id:str|None=Field(default=None,pattern=r'^[a-f0-9]{32}$')
    category:Category='shirt'
    quality:Literal['fast','balanced','high']='balanced'
    seed:int=Field(default=42,ge=0,le=4294967295)
    consent_local_image:bool=False
    consent_remote:bool=False
    override_warnings:bool=False
    @model_validator(mode='after')
    def source(self):
        if bool(self.clothing_id)==bool(self.garment_id):raise ValueError('Select exactly one catalogue or uploaded garment')
        return self


class JobView(StrictModel):
    id:str
    status:Literal['queued','preparing','loading_model','processing','finalizing','completed','failed','cancelled','expired']
    provider:str
    model:str
    created_at:str
    started_at:str|None=None
    completed_at:str|None=None
    processing_duration:float|None=None
    progress:float|None=None
    error:dict|None=None
    expires_at:str
    timings:dict[str,float]=Field(default_factory=dict)
    configuration:dict=Field(default_factory=dict)
    label:str='AI visualization · still image · fit, identity and product fidelity are not guaranteed'
