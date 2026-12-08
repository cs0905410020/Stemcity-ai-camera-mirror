from sqlalchemy.orm import Session
from app.services.virtual_tryon.catalogue import ClothingCatalogueService
from app.services.assets.catalogue import AssetCatalogueService
from app.schemas.assistant import AssistantContext,REGISTRY


class OutfitRecommendationService:
    def __init__(self,db:Session):self.db=db
    def recommend(self,context:AssistantContext):
        formal=context.occasion in ['Interview','Business meeting','Presentation','Wedding','Formal event','Office']
        items=ClothingCatalogueService(self.db).list()
        desired='blazer' if formal else 't-shirt'
        preferences=context.preferences.lower()
        if 'jacket' in preferences:desired='jacket'
        ranked=sorted(items,key=lambda item:(item.category!=desired,item.id))
        if not ranked:return {'available':False,'explanation':'No active clothing is available. Seed or add catalogue items first.'}
        item=ranked[0];color='Navy Blue' if formal else 'Beige'
        preferred=next((c for c in REGISTRY['colors'] if c.lower() in preferences and c in item.colors),None)
        color=preferred or (color if color in item.colors else item.colors[0])
        glasses=AssetCatalogueService(self.db,'eyewear').list(category='Eyeglasses')
        accessories=AssetCatalogueService(self.db,'accessories').list(category='Ties' if formal else 'Necklaces')
        overlays=[]
        if glasses:overlays.append({'kind':'eyewear','item_id':glasses[0].id,'color':'#292b30'})
        if accessories:overlays.append({'kind':'accessories','item_id':accessories[0].id,'color':'#293d67' if formal else '#cdbb99'})
        return {'available':True,'occasion':context.occasion,'suggested_outfit':item.name,'color_combination':[color,'White' if formal else 'Blue'],'suggested_eyewear':glasses[0].name if glasses else None,'suggested_accessories':[a.name for a in accessories[:1]],'alternative_outfit':ranked[1].name if len(ranked)>1 else None,'configuration':{'clothing':{'clothing_id':item.id,'color':color,'pattern':'Solid' if 'Solid' in item.patterns else item.patterns[0],'width':1,'height':1,'offset':{'x':0,'y':0}},'overlays':overlays},'explanation':f'For {context.occasion}, a {item.category} in {color} with a restrained pattern provides coordinated visible styling. Keep existing grooming if preferred; avoid stacking accessories. Recommendations use catalogue metadata and your stated preferences, not facial appearance.'}
