import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.schemas.tracking import Frame, TrackingResult
from app.schemas.presentation import PracticeSettings,SessionEnd,InterviewStart,InterviewAnswer,Goal
from app.schemas.assistant import MirrorAction
from app.schemas.ai import AISettings,GenerateRequest,GarmentUpload,PreprocessRequest,JobView
from app.schemas.clothing import ClothingResponse, GarmentConfiguration
from app.schemas.assets import AssetResponse,OverlayConfiguration

target = Path(__file__).resolve().parents[2] / 'shared' / 'api-contracts'
for model in (Frame, TrackingResult, ClothingResponse, GarmentConfiguration,AssetResponse,OverlayConfiguration,PracticeSettings,SessionEnd,InterviewStart,InterviewAnswer,Goal,MirrorAction,AISettings,GenerateRequest,GarmentUpload,PreprocessRequest,JobView):
    (target / f'{model.__name__}.schema.json').write_text(json.dumps(model.model_json_schema(), indent=2) + '\n', encoding='utf-8')
