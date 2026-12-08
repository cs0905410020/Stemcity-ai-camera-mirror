from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class Frame(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: Literal["frame"]
    frame_id: int = Field(ge=0, le=9_007_199_254_740_991)
    timestamp: float = Field(ge=0, le=9_000_000_000_000, allow_inf_nan=False)
    image: str = Field(max_length=400_000, min_length=4)


class Landmark(BaseModel):
    x: float
    y: float
    z: float
    visibility: float | None = None


class ModelStatus(BaseModel):
    state: Literal["idle", "ready", "unavailable"] = "idle"
    detail: str | None = None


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
    models: dict[str, ModelStatus]
