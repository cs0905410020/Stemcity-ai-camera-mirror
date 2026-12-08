from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class Frame(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: Literal["frame"]
    frame_id: int = Field(ge=0, le=9_007_199_254_740_991)
    timestamp: float = Field(ge=0, le=9_000_000_000_000, allow_inf_nan=False)
    image: str = Field(max_length=400_000, min_length=4)
    segmentation: bool = False
    coaching: bool = False
    hands: bool = False


class Landmark(BaseModel):
    x: float
    y: float
    z: float
    visibility: float | None = None


class ModelStatus(BaseModel):
    state: Literal["idle", "ready", "unavailable"] = "idle"
    detail: str | None = None


class SegmentationMask(BaseModel):
    image: str
    width: int
    height: int


class GazeEstimate(BaseModel):
    available:bool
    reason:str|None=None
    horizontal:float|None=Field(default=None,allow_inf_nan=False)
    vertical:float|None=Field(default=None,allow_inf_nan=False)
    quality:float|None=Field(default=None,ge=0,le=1,allow_inf_nan=False)
    eye_visibility:bool=False
    method:str|None=None


class PostureMeasurement(BaseModel):
    available:bool
    reason:str|None=None
    quality:float|None=Field(default=None,ge=0,le=1,allow_inf_nan=False)
    shoulder_tilt:float|None=Field(default=None,allow_inf_nan=False)
    center_x:float|None=Field(default=None,allow_inf_nan=False)
    shoulder_width:float|None=Field(default=None,allow_inf_nan=False)
    neck_offset:float|None=Field(default=None,allow_inf_nan=False)
    torso_tilt:float|None=Field(default=None,allow_inf_nan=False)
    forward_proxy:float|None=Field(default=None,allow_inf_nan=False)
    method:str|None=None


class WristPosition(BaseModel):
    x:float=Field(ge=0,le=1,allow_inf_nan=False)
    y:float=Field(ge=0,le=1,allow_inf_nan=False)


class GestureMeasurement(BaseModel):
    available:bool
    visible_wrists:int=Field(ge=0,le=2)
    wrists:list[WristPosition]=Field(max_length=2)
    detailed_hands:int=Field(ge=0,le=2)
    method:str


class CoachingMeasurements(BaseModel):
    timestamp:float
    face_visible:bool
    head:dict[str,float]|None=None
    gaze:GazeEstimate
    posture:PostureMeasurement
    gestures:GestureMeasurement


class TrackingResult(BaseModel):
    type: Literal["tracking"] = "tracking"
    frame_id: int
    timestamp: float
    processing_ms: float
    face: list[Landmark] = []
    pose: list[Landmark] = []
    face_confidence: float | None = None
    pose_confidence: float | None = None
    head_orientation: dict[str, float] | None = None
    person_count: int = 0
    primary_id: int | None = None
    segmentation: SegmentationMask | None = None
    face_geometry: dict | None = None
    hands: list[list[Landmark]] = []
    coaching: CoachingMeasurements | None = None
    models: dict[str, ModelStatus]
