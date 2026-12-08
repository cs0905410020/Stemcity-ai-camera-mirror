from pathlib import Path
from app.schemas.tracking import ModelStatus


class FaceTrackingService:
    """One CPU task instance per connection. Called only on its worker thread."""
    filename = "face_landmarker.task"

    def __init__(self, model_dir: Path,delegate:str='CPU'):
        self.path = model_dir / self.filename
        self.task = None
        self.status = ModelStatus()
        self.delegate=delegate

    def initialize(self,factory):
        import mediapipe as mp
        delegates=['GPU','CPU'] if self.delegate=='GPU' else ['CPU']
        for delegate in delegates:
            try:
                base=mp.tasks.BaseOptions(model_asset_path=str(self.path),delegate=getattr(mp.tasks.BaseOptions.Delegate,delegate))
                self.task=factory(base)
                self.status=ModelStatus(state='ready',detail='GPU unavailable; using CPU.' if delegate!=self.delegate else None)
                return
            except Exception:
                if delegate==delegates[-1]:raise

    def load(self):
        if self.task or self.status.state == "unavailable":
            return
        try:
            import mediapipe as mp
            self.initialize(lambda base: mp.tasks.vision.FaceLandmarker.create_from_options(
                mp.tasks.vision.FaceLandmarkerOptions(
                    base_options=base,
                    running_mode=mp.tasks.vision.RunningMode.VIDEO,
                    num_faces=3, output_facial_transformation_matrixes=True)))
        except Exception:
            self.status = ModelStatus(state="unavailable", detail="Face model unavailable. Run python scripts/download_models.py and reconnect.")

    def detect(self, image, timestamp: int):
        self.load()
        if self.task is None:
            return None
        try:
            return self.task.detect_for_video(image, timestamp)
        except Exception:
            self.status = ModelStatus(state="unavailable", detail=f"{self.filename} inference failed. Reconnect to retry.")
            return None

    def close(self):
        if self.task:
            self.task.close()
            self.task = None
