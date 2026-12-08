import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.schemas.tracking import Frame, TrackingResult

target = Path(__file__).resolve().parents[2] / 'shared' / 'api-contracts'
for model in (Frame, TrackingResult):
    (target / f'{model.__name__}.schema.json').write_text(json.dumps(model.model_json_schema(), indent=2) + '\n', encoding='utf-8')
