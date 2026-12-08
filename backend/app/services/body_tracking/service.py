from app.services.face_tracking.service import FaceTrackingService
from app.schemas.tracking import ModelStatus


class BodyTrackingService(FaceTrackingService):
    filename = "pose_landmarker_lite.task"
    segmentation_enabled = False

    def load(self):
        if self.task or self.status.state == "unavailable":
            return
        try:
            import mediapipe as mp
            self.initialize(lambda base: mp.tasks.vision.PoseLandmarker.create_from_options(
                mp.tasks.vision.PoseLandmarkerOptions(
                    base_options=base,
                    running_mode=mp.tasks.vision.RunningMode.VIDEO, num_poses=3,
                    output_segmentation_masks=self.segmentation_enabled)))
        except Exception:
            self.status = ModelStatus(state="unavailable", detail="Pose model unavailable. Run python scripts/download_models.py and reconnect.")
