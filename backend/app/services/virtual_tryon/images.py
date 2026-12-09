import base64
import binascii
import hashlib
import io
import warnings
import cv2
import numpy as np
from PIL import Image,ImageOps,UnidentifiedImageError
from fastapi import HTTPException


def fail(code:str,message:str,status:int=422):raise HTTPException(status,detail={'code':code,'message':message})


def decode_image(value:str,minimum:int=128)->Image.Image:
    try:
        raw=value.split(',',1)[1] if value.startswith('data:') else value
        data=base64.b64decode(raw,validate=True)
        if len(data)>6_000_000:fail('image_too_large','Use an image of at most 6 MB',413)
        with warnings.catch_warnings():
            warnings.simplefilter('error',Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as image:
                if image.format not in ['JPEG','PNG','WEBP']:fail('invalid_image','Only actual JPEG, PNG or WebP image content is supported')
                if image.width*image.height>12_000_000 or max(image.size)>4096:fail('image_too_large','Maximum 4096 px / 12 megapixels',413)
                if min(image.size)<minimum:fail('invalid_resolution',f'Each image dimension must be at least {minimum}px')
                if getattr(image,'n_frames',1)!=1:fail('invalid_image','Animated images are unsupported')
                image.load();return ImageOps.exif_transpose(image).convert('RGBA')
    except (OSError,ValueError,binascii.Error,UnidentifiedImageError,Image.DecompressionBombWarning,Image.DecompressionBombError):fail('invalid_image','Image content could not be decoded')


def png(image:Image.Image)->bytes:
    buffer=io.BytesIO();image.save(buffer,format='PNG');return buffer.getvalue()


class ImageQualityService:
    def assess(self,image:Image.Image)->dict:
        gray=cv2.cvtColor(np.array(image.convert('RGB')),cv2.COLOR_RGB2GRAY)
        brightness=float(gray.mean());blur=float(cv2.Laplacian(cv2.resize(gray,(320,320)),cv2.CV_64F).var());messages=[]
        if min(image.size)<512:messages.append('Capture at least 512 pixels on the shorter side for useful garment detail.')
        if brightness<35:messages.append('Improve the lighting if comfortable.')
        if brightness>225:messages.append('Reduce overexposure to preserve garment detail.')
        if blur<20:messages.append('The image has little edge detail; stand still briefly or check camera focus.')
        return {'width':image.width,'height':image.height,'brightness':round(brightness,2),'edge_variance':round(blur,2),'warnings':messages,'person_validation':'Use the existing live face/pose status. Pixel quality checks do not prove person count or garment identity.','valid':min(image.size)>=256}


class GarmentPreprocessingService:
    """Pixel-preserving alpha/crop processing; GrabCut is not semantic garment recognition."""
    def process(self,image:Image.Image,remove_background:bool=False,rotation:int=0,crop=None):
        source=image
        if crop:
            x,y,w,h=crop;source=source.crop((round(x*source.width),round(y*source.height),round((x+w)*source.width),round((y+h)*source.height)))
        if rotation:source=source.rotate(-rotation,expand=True)
        source=source.copy();source.thumbnail((1536,1536))
        pixels=np.array(source);alpha=pixels[:,:,3]
        method='existing alpha' if int(alpha.min())<255 else 'opaque image retained'
        if remove_background and int(alpha.min())==255:
            rgb=np.array(source.convert('RGB'));mask=np.zeros(rgb.shape[:2],np.uint8);h,w=mask.shape
            cv2.grabCut(rgb,mask,(max(1,w//20),max(1,h//20),max(2,w-w//10),max(2,h-h//10)),np.zeros((1,65),np.float64),np.zeros((1,65),np.float64),3,cv2.GC_INIT_WITH_RECT)
            alpha=np.where((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD),255,0).astype(np.uint8);alpha=cv2.GaussianBlur(alpha,(3,3),.6)
            if np.count_nonzero(alpha>127)<h*w*.03:fail('garment_mask_failed','Background removal found too little foreground. Use a transparent product image or disable removal.')
            pixels[:,:,3]=alpha;source=Image.fromarray(pixels);method='GrabCut foreground estimate; inspect edges'
        box=source.getbbox()
        if not box:fail('empty_garment','Garment image is completely transparent')
        source=source.crop(box)
        return source,{'method':method,'width':source.width,'height':source.height,'sha256':hashlib.sha256(png(source)).hexdigest(),'orientation':'user supplied; no automatic semantic orientation detection','category_validation':'user-selected category; semantic garment recognition unavailable','preservation':'Original RGB pixels retained inside the foreground; logos/seams are not separately recognized','mask_confidence':None,'anchor_configuration':{'left_shoulder':{'x':.75,'y':.18},'right_shoulder':{'x':.25,'y':.18},'left_hip':{'x':.7,'y':.88},'right_hip':{'x':.3,'y':.88}},'warnings':['Check crop, neckline and mask. Foreground estimation can remove garment detail.']}
