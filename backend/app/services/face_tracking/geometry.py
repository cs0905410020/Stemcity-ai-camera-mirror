import math


class FaceGeometryService:
    """Derived anchors from the existing face task; no model and no persistence."""
    INDICES={'forehead':10,'chin':152,'nose_bridge':168,'nose_tip':1,'eye_left':33,'eye_right':263,
             'temple_left':234,'temple_right':454,'lip_left':61,'lip_right':291,'upper_lip':13,
             'lower_lip':14,'brow_left':70,'brow_right':300,'cheek_left':93,'cheek_right':323}

    def calculate(self,landmarks,width:int,height:int):
        if len(landmarks)<455:
            return None
        anchors={name:{'x':landmarks[i].x,'y':landmarks[i].y,'z':landmarks[i].z} for name,i in self.INDICES.items()}
        def distance(a,b):
            return math.hypot((anchors[a]['x']-anchors[b]['x'])*width,(anchors[a]['y']-anchors[b]['y'])*height)
        return {'anchors':anchors,'face_width_px':distance('temple_left','temple_right'),
                'face_height_px':distance('forehead','chin'),'eye_distance_px':distance('eye_left','eye_right'),
                'ear_anchors_available':False}
