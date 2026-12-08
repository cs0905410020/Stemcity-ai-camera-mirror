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
        self.face = FaceTrackingService(settings.model_dir)
        self.body = BodyTrackingService(settings.model_dir)
        self.last_timestamp = -1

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
        self.body.load()
        face_result = pose_result = None
        if self.face.task or self.body.task:
            import mediapipe as mp
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
            timestamp = max(self.last_timestamp + 1, int(frame.timestamp))
            self.last_timestamp = timestamp
            face_result = self.face.detect(image, timestamp)
            pose_result = self.body.detect(image, timestamp)
        faces = face_result.face_landmarks[0] if face_result and face_result.face_landmarks else []
        poses = pose_result.pose_landmarks[0] if pose_result and pose_result.pose_landmarks else []
        orientation = None
        if face_result and len(face_result.facial_transformation_matrixes):
            r = np.asarray(face_result.facial_transformation_matrixes[0])[:3, :3]
            orientation = {"pitch": math.degrees(math.atan2(r[2, 1], r[2, 2])),
                           "yaw": math.degrees(math.atan2(-r[2, 0], math.hypot(r[0, 0], r[1, 0]))),
                           "roll": math.degrees(math.atan2(r[1, 0], r[0, 0]))}
        return TrackingResult(frame_id=frame.frame_id, timestamp=frame.timestamp,
            processing_ms=round((time.perf_counter() - start) * 1000, 1),
            face=[Landmark(x=p.x, y=p.y, z=p.z) for p in faces],
            pose=[Landmark(x=p.x, y=p.y, z=p.z, visibility=p.visibility) for p in poses],
            # Face Tasks exposes no per-result detection confidence.
            pose_confidence=float(np.mean([p.visibility for p in poses])) if poses else None,
            head_orientation=orientation, models={"face": self.face.status, "pose": self.body.status})

    def close(self):
        self.face.close()
        self.body.close()
