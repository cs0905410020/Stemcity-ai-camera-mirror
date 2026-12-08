import base64
import math
import struct
import time
import cv2
import numpy as np
from app.core.config import Settings
from app.schemas.tracking import Frame, Landmark, TrackingResult
from app.services.face_tracking.service import FaceTrackingService
from app.services.body_tracking.service import BodyTrackingService
from app.services.body_tracking.primary import PrimaryPersonSelector
from app.schemas.tracking import SegmentationMask
from app.services.face_tracking.geometry import FaceGeometryService
from app.services.hand_tracking import HandTrackingService
from app.services.presentation.head import HeadOrientationService
from app.services.presentation.measurements import GazeEstimationService,PostureAnalysisService,GestureAnalysisService
from app.services.virtual_tryon.segmentation import HumanSegmentationService


def jpeg_dimensions(data: bytes) -> tuple[int, int]:
    """Read JPEG dimensions before OpenCV allocates decoded pixel memory."""
    if not data.startswith(b"\xff\xd8"):
        raise ValueError("Only JPEG frames are accepted")
    offset = 2
    while offset + 4 <= len(data):
        if data[offset] != 255:
            raise ValueError("Invalid JPEG")
        while offset < len(data) and data[offset] == 255:
            offset += 1
        if offset + 3 > len(data):
            break
        marker = data[offset]
        offset += 1
        if marker in (0xD9, 0xDA):
            break
        length = int.from_bytes(data[offset:offset + 2], "big")
        if length < 2 or offset + length > len(data):
            break
        if marker in (0xC0, 0xC1, 0xC2):
            if length < 7:
                break
            height, width = struct.unpack(">HH", data[offset + 3:offset + 7])
            return width, height
        offset += length
    raise ValueError("Invalid JPEG dimensions")


class TrackingService:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.face = FaceTrackingService(settings.model_dir,settings.model_delegate)
        self.body = BodyTrackingService(settings.model_dir,settings.model_delegate)
        self.hand = HandTrackingService(settings.model_dir)
        self.last_timestamp = -1
        self.primary = PrimaryPersonSelector()
        self.face_geometry = FaceGeometryService()

    def process(self, frame: Frame) -> TrackingResult:
        start = time.perf_counter()
        try:
            data = base64.b64decode(frame.image, validate=True)
        except Exception as exc:
            raise ValueError("Invalid base64 JPEG") from exc
        if len(data) > self.settings.max_frame_bytes:
            raise ValueError("Frame exceeds byte limit")
        width, height = jpeg_dimensions(data)
        if not width or not height or width * height > self.settings.max_frame_pixels or max(width, height) > 640:
            raise ValueError("Frame exceeds 640px / 307200 pixel limit")
        bgr = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError("JPEG cannot be decoded")
        # Import failure is represented by explicit model statuses, never invented landmarks.
        self.face.load()
        if self.body.segmentation_enabled != frame.segmentation:
            self.body.close()
            self.body.segmentation_enabled = frame.segmentation
            from app.schemas.tracking import ModelStatus
            self.body.status = ModelStatus()
        self.body.load()
        if frame.hands:self.hand.load()
        elif self.hand.task:self.hand.close()
        face_result = pose_result = hand_result = None
        if self.face.task or self.body.task:
            import mediapipe as mp
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
            timestamp = max(self.last_timestamp + 1, int(frame.timestamp))
            self.last_timestamp = timestamp
            face_result = self.face.detect(image, timestamp)
            pose_result = self.body.detect(image, timestamp)
            if frame.hands:hand_result=self.hand.detect(image,timestamp)
        all_poses = pose_result.pose_landmarks if pose_result else []
        primary_index = self.primary.select(all_poses, frame.timestamp)
        poses = all_poses[primary_index] if primary_index is not None else []
        all_faces = face_result.face_landmarks if face_result else []
        face_index = None
        if all_faces:
            # Associate a face with the selected body's nose, not a bystander's face.
            if poses:
                distances = [math.hypot(face[1].x - poses[0].x, face[1].y - poses[0].y) for face in all_faces]
                nearest = int(np.argmin(distances))
                if distances[nearest] < .18:
                    face_index = nearest
            elif len(all_faces) == 1 and not all_poses:
                face_index = 0
        faces = all_faces[face_index] if face_index is not None else []
        segmentation = None
        if primary_index is not None and pose_result.segmentation_masks:
            mask = pose_result.segmentation_masks[primary_index].numpy_view()
            mw, mh = 160, max(1, round(160 * height / width))
            alpha = HumanSegmentationService().refine(mask,mw,mh)
            _, encoded = cv2.imencode('.png', alpha)
            segmentation = SegmentationMask(image=base64.b64encode(encoded).decode(), width=mw, height=mh)
        orientation = None
        if face_index is not None and len(face_result.facial_transformation_matrixes) > face_index:
            orientation=HeadOrientationService().measure(face_result.facial_transformation_matrixes[face_index])
        hands=[]
        # Associate hands to the selected pose's wrists; do not coach bystander hands.
        if hand_result and poses:
            for hand in hand_result.hand_landmarks:
                if any(poses[i].visibility>.65 and math.hypot(hand[0].x-poses[i].x,hand[0].y-poses[i].y)<.12 for i in [15,16]):hands.append(hand)
        coaching=None
        if frame.coaching:
            coaching={'gaze':GazeEstimationService().measure(faces,orientation,width,height),'posture':PostureAnalysisService().measure(poses,width,height),'gestures':GestureAnalysisService().measure(poses,hands),'face_visible':bool(faces),'head':orientation,'timestamp':frame.timestamp}
        return TrackingResult(frame_id=frame.frame_id, timestamp=frame.timestamp,
            processing_ms=round((time.perf_counter() - start) * 1000, 1),
            face=[Landmark(x=p.x, y=p.y, z=p.z) for p in faces],
            pose=[Landmark(x=p.x, y=p.y, z=p.z, visibility=p.visibility) for p in poses],
            # Face Tasks exposes no per-result detection confidence.
            pose_confidence=float(np.mean([p.visibility for p in poses])) if poses else None,
            head_orientation=orientation, person_count=max(len(all_poses), len(all_faces)),
            primary_id=self.primary.generation if primary_index is not None else None,
            segmentation=segmentation, face_geometry=self.face_geometry.calculate(faces,width,height),
            hands=[[Landmark(x=p.x,y=p.y,z=p.z) for p in hand] for hand in hands],coaching=coaching,
            models={"face": self.face.status, "pose": self.body.status, **({"hands":self.hand.status} if frame.hands else {})})

    def close(self):
        self.face.close()
        self.body.close()
        self.hand.close()
