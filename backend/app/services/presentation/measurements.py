"""Image-space measurements only; no psychological or medical interpretation."""
import math
from typing import Any


def visible(point:Any,threshold:float=.65)->bool:
    confidence=getattr(point,'visibility',None)
    return 0<=point.x<=1 and 0<=point.y<=1 and (confidence is None or confidence>=threshold) and all(math.isfinite(v) for v in [point.x,point.y,point.z])


class GazeEstimationService:
    def measure(self,face:list,orientation:dict|None,width:int,height:int)->dict:
        unavailable={'available':False,'reason':'Iris/eye geometry unavailable','horizontal':None,'vertical':None,'quality':None,'eye_visibility':False}
        if len(face)<478 or not orientation:return unavailable
        if abs(orientation['yaw'])>40 or abs(orientation['pitch'])>35:return {**unavailable,'reason':'Head turned beyond the supported gaze range'}
        eyes=[]
        for a,b,top,bottom,iris in [(33,133,159,145,468),(362,263,386,374,473)]:
            points=[face[i] for i in [a,b,top,bottom,iris]]
            if not all(visible(p) for p in points):return unavailable
            left,right=sorted([face[a],face[b]],key=lambda p:p.x)
            span=(right.x-left.x)*width;opening=(face[bottom].y-face[top].y)*height
            if span<12 or opening<max(2,span*.09):return {**unavailable,'reason':'Eyes too small, closed or uncertain; blink naturally'}
            x=(face[iris].x-left.x)/(right.x-left.x)-.5
            y=(face[iris].y-face[top].y)/(face[bottom].y-face[top].y)-.5
            if abs(x)>.65 or abs(y)>1.1:return unavailable
            eyes.append((x,y,min(1,span/35)*min(1,opening/span/.18)))
        if abs(eyes[0][0]-eyes[1][0])>.25:return {**unavailable,'reason':'Eye estimates disagree; check eyewear or lighting'}
        return {'available':True,'reason':None,'horizontal':sum(e[0] for e in eyes)/2,'vertical':sum(e[1] for e in eyes)/2,'quality':min(e[2] for e in eyes),'eye_visibility':True,'method':'iris position relative to eye corners/lids; geometry quality is not detection probability'}


class PostureAnalysisService:
    def measure(self,pose:list,width:int,height:int)->dict:
        if len(pose)<33 or not all(visible(pose[i]) and getattr(pose[i],'visibility',None) is not None for i in [11,12]):return {'available':False,'reason':'Both shoulders must be visible'}
        a,b=pose[11],pose[12];dx=abs(a.x-b.x)*width;dy=(a.y-b.y)*height
        if dx<20:return {'available':False,'reason':'Shoulder span too small or strongly turned'}
        sx,sy=(a.x+b.x)/2,(a.y+b.y)/2
        metrics={'available':True,'quality':min(a.visibility,b.visibility),'shoulder_tilt':math.degrees(math.atan2(dy,dx)),'center_x':sx,'shoulder_width':dx/width,'neck_offset':None,'torso_tilt':None,'forward_proxy':None}
        if visible(pose[0]):
            metrics['neck_offset']=(pose[0].x-sx)*width/dx
            metrics['forward_proxy']=(pose[0].z-(a.z+b.z)/2)/(dx/width)
        if all(visible(pose[i]) for i in [23,24]):
            hx,hy=(pose[23].x+pose[24].x)/2,(pose[23].y+pose[24].y)/2
            metrics['torso_tilt']=math.degrees(math.atan2((sx-hx)*width,(hy-sy)*height))
        metrics['method']='Image-space shoulder/torso angles; forward_proxy is relative model depth, not a physical lean angle'
        return metrics


class GestureAnalysisService:
    def measure(self,pose:list,hands:list)->dict:
        wrists=[]
        if len(pose)>=33:
            wrists=[{'x':pose[i].x,'y':pose[i].y} for i in [15,16] if visible(pose[i])]
        return {'available':bool(wrists),'visible_wrists':len(wrists),'wrists':wrists,'detailed_hands':len(hands),'method':'Pose wrist motion; optional 21-point hand details only when enabled'}
