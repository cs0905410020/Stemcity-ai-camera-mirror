from pathlib import Path
from app.schemas.tracking import ModelStatus


class HandTrackingService:
    def __init__(self,model_dir:Path):
        self.path=model_dir/'hand_landmarker.task';self.task=None;self.status=ModelStatus()
    def load(self)->None:
        if self.task or self.status.state=='unavailable':return
        if not self.path.is_file():self.status=ModelStatus(state='unavailable',detail='Optional hand model is not installed');return
        try:
            from mediapipe.tasks.python import BaseOptions
            from mediapipe.tasks.python.vision import HandLandmarker,HandLandmarkerOptions,RunningMode
            self.task=HandLandmarker.create_from_options(HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(self.path)),running_mode=RunningMode.VIDEO,num_hands=2,min_hand_detection_confidence=.6,min_hand_presence_confidence=.6,min_tracking_confidence=.6))
            self.status=ModelStatus(state='ready')
        except Exception:
            self.close();self.status=ModelStatus(state='unavailable',detail='Optional hand model could not initialize')
    def detect(self,image,timestamp:int):
        if not self.task:return None
        try:return self.task.detect_for_video(image,timestamp)
        except Exception:
            self.close();self.status=ModelStatus(state='unavailable',detail='Hand inference unavailable');return None
    def close(self)->None:
        if self.task:self.task.close();self.task=None
