from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.base import get_db
from app.repositories.settings import read_settings, save_settings
from app.services.metrics import ProcessMetrics

router = APIRouter(prefix="/api/v1")
metrics = ProcessMetrics()


@router.get('/system/metrics')
def system_metrics():
    return metrics.sample()


class Health(BaseModel):
    status: str = "ok"
    version: str = "0.1.0"


class MirrorPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    show_face: bool = True
    show_pose: bool = True
    tracking_fps: int = Field(default=15, ge=1, le=30)


@router.get("/health", response_model=Health)
def health():
    return Health()


@router.get("/system/status")
def system_status():
    return {"processing": "local inference", "configured_delegate":settings.model_delegate,"frame_storage": False, "models": {
        "face": {"installed": (settings.model_dir / "face_landmarker.task").is_file()},
        "pose": {"installed": (settings.model_dir / "pose_landmarker_lite.task").is_file()}},
        "implemented_phases": [1, 2, 3, 4, 5, 6, 7],
        "phase8_status":"partial: enhanced preview and AI provider infrastructure; real-model generation requires configured compatible compute"}


@router.get("/settings", response_model=MirrorPreferences)
def get_settings(db: Session = Depends(get_db)):
    return read_settings(db)


@router.put("/settings", response_model=MirrorPreferences)
def put_settings(values: MirrorPreferences, db: Session = Depends(get_db)):
    return save_settings(db, values.model_dump())
