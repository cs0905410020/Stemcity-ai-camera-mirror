from app.services.face_tracking.service import FaceTrackingService
from app.schemas.tracking import ModelStatus


class BodyTrackingService(FaceTrackingService):
    filename = "pose_landmarker_lite.task"

    def load(self):
        if self.task or self.status.state == "unavailable":
            return
        try:
            import mediapipe as mp
            self.task = mp.tasks.vision.PoseLandmarker.create_from_options(
                mp.tasks.vision.PoseLandmarkerOptions(
                    base_options=mp.tasks.BaseOptions(model_asset_path=str(self.path)),
                    running_mode=mp.tasks.vision.RunningMode.VIDEO, num_poses=1))
            self.status = ModelStatus(state="ready")
        except Exception:
            self.status = ModelStatus(state="unavailable", detail="Pose model unavailable. Run python scripts/download_models.py and reconnect.")
