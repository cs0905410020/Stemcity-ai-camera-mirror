import cv2
import numpy as np


class HumanSegmentationService:
    """Refine the existing primary MediaPipe person mask without initializing a second model."""
    def refine(self,mask:np.ndarray,width:int,height:int)->np.ndarray:
        if mask.ndim!=2 or not np.isfinite(mask).all():raise ValueError('Invalid person segmentation mask')
        resized=cv2.resize(np.clip(mask,0,1).astype(np.float32),(width,height),interpolation=cv2.INTER_LINEAR)
        alpha=(resized>.75).astype(np.uint8)*255
        closed=cv2.morphologyEx(alpha,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
        return cv2.GaussianBlur(closed,(3,3),.65)


class HumanParsingService:
    def capabilities(self):return {'available':False,'reason':'No separately licensed semantic parsing model is installed. Person mask plus pose capsules are not face/hair/arm/clothing masks. The optional FASHN evaluation pipeline uses its own restricted parser.','supported_live_masks':['person','background'],'unsupported_live_masks':['face','hair','neck','upper_body','lower_body','left_arm','right_arm','hands','existing_clothing']}


class AIGroomingProvider:
    def check_availability(self):return {'available':False,'reason':'No licensed and validated identity-preserving grooming model installed. Existing 2D grooming remains available.'}


class ExperimentalVideoTryOn:
    enabled=False
    def capabilities(self):return {'available':False,'enabled':False,'requirements':['licensed temporal model','compatible hardware','measured latency','temporal stability validation'],'reason':'Still-image generation is never represented as photorealistic live video.'}
