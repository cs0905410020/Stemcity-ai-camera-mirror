import re
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator,model_validator
from app.schemas.clothing import Offset, Point

AssetKind = Literal['hairstyles','grooming','eyewear','accessories']
Slot = Literal['hair','beard','moustache','eyewear','earrings','necklace','headwear','hairband','tie','bowtie']


def validate_asset_path(value: str) -> str:
    if value == '':
        return value
    if not re.fullmatch(r'/assets/[a-zA-Z0-9_/-]+\.(png|webp|svg)',value) or '..' in value or '//' in value:
        raise ValueError('Only local PNG/WebP/SVG asset paths are allowed')
    return value


class AnchorConfiguration(BaseModel):
    model_config = ConfigDict(extra='forbid')
    target: Literal['hair','beard','moustache','eyewear','ears','head','neck','tie','bowtie']
    # Rectangle in normalized source-image space mapped to the observed target quad.
    origin: Point = Field(default_factory=lambda: Point(x=0,y=0))
    extent: Point = Field(default_factory=lambda: Point(x=1,y=1))
    minimum_confidence: float = Field(default=.6,ge=.3,le=1)
    @model_validator(mode='after')
    def valid_extent(self):
        if self.extent.x<=self.origin.x or self.extent.y<=self.origin.y:
            raise ValueError('Source anchor rectangle must have positive area')
        return self


class TransformConfiguration(BaseModel):
    model_config = ConfigDict(extra='forbid')
    width: float = Field(default=1,ge=.1,le=4,allow_inf_nan=False)
    height: float = Field(default=1,ge=.1,le=4,allow_inf_nan=False)
    offset: Offset = Field(default_factory=Offset)
    rotation: float = Field(default=0,ge=-180,le=180,allow_inf_nan=False)
    perspective: bool = False


class RenderingConfiguration(BaseModel):
    model_config = ConfigDict(extra='forbid')
    slot: Slot
    order: int = Field(ge=0,le=100)
    background_order: int = Field(default=5,ge=0,le=100)
    occlusion: Literal['none','person-cutout'] = 'none'
    lens_path: str = ''
    max_yaw: float = Field(default=55,ge=10,le=85)
    max_pitch: float = Field(default=45,ge=10,le=85)
    _lens_path = field_validator('lens_path')(validate_asset_path)


class AssetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    kind: AssetKind
    category: str
    subcategory: str
    asset_path: str
    thumbnail_path: str
    foreground_path: str
    background_path: str
    color_mask_path: str
    anchor_config: AnchorConfiguration
    transform_config: TransformConfiguration
    rendering_config: RenderingConfiguration
    colors: list[str]
    active: bool
    sort_order: int
    created_at: datetime | None
    updated_at: datetime | None
    variants: list[dict] = []
    _asset_paths = field_validator('asset_path','thumbnail_path','foreground_path','background_path','color_mask_path')(validate_asset_path)


class OverlayConfiguration(BaseModel):
    model_config = ConfigDict(extra='forbid')
    kind: AssetKind
    item_id: int = Field(gt=0)
    color: str = Field(default='#30231d',pattern=r'^#[0-9a-fA-F]{6}$')
    lens_color: str = Field(default='#84a7bd',pattern=r'^#[0-9a-fA-F]{6}$')
    lens_opacity: float = Field(default=.15,ge=0,le=1,allow_inf_nan=False)
    width: float = Field(default=1,ge=.5,le=1.8,allow_inf_nan=False)
    height: float = Field(default=1,ge=.5,le=1.8,allow_inf_nan=False)
    offset: Offset = Field(default_factory=Offset)
    rotation: float = Field(default=0,ge=-45,le=45,allow_inf_nan=False)
    visible: bool = True


class ConfiguredOverlay(BaseModel):
    item:AssetResponse
    configuration:OverlayConfiguration
    rendering:Literal['landmark-2d']='landmark-2d'
