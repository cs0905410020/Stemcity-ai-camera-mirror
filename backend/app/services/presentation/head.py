import math
import numpy as np


class HeadOrientationService:
    """Euler angles from the existing Face Tasks transform, not inferred emotions."""
    def measure(self,matrix)->dict[str,float]|None:
        r=np.asarray(matrix)
        if r.shape!=(4,4) or not np.isfinite(r).all():return None
        return {'pitch':math.degrees(math.atan2(r[2,1],r[2,2])),'yaw':math.degrees(math.atan2(-r[2,0],math.hypot(r[0,0],r[1,0]))),'roll':math.degrees(math.atan2(r[1,0],r[0,0]))}
