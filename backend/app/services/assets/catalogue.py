from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session
from app.models.entities import Hairstyle, GroomingItem, Eyewear, Accessory, AssetVariant
from app.schemas.assets import AssetKind, AssetResponse, OverlayConfiguration,AnchorConfiguration,TransformConfiguration,RenderingConfiguration

TABLES = {'hairstyles': Hairstyle,'grooming': GroomingItem,'eyewear': Eyewear,'accessories': Accessory}


class AssetCatalogueService:
    def __init__(self,db: Session,kind: AssetKind):
        self.db,self.kind,self.model=db,kind,TABLES[kind]

    def serialize(self,item,variants: list[AssetVariant]) -> AssetResponse:
        values={column.name:getattr(item,column.name) for column in item.__table__.columns}
        defaults={'hairstyles':('hair','hair'),'grooming':('beard','beard'),'eyewear':('eyewear','eyewear'),'accessories':('head','headwear')}
        target,slot=defaults[self.kind]
        values['anchor_config']=values['anchor_config'] or AnchorConfiguration(target=target).model_dump()
        values['transform_config']=values['transform_config'] or TransformConfiguration().model_dump()
        values['rendering_config']=values['rendering_config'] or RenderingConfiguration(slot=slot,order=50).model_dump()
        return AssetResponse(**values,kind=self.kind,variants=[{'name':v.name,**v.properties} for v in variants if v.item_id == item.id])

    def list(self,category=None,subcategory=None,active=True,search=None) -> list[AssetResponse]:
        query=select(self.model).where(self.model.active==active)
        if category:
            query=query.where(self.model.category==category)
        if subcategory:
            query=query.where(self.model.subcategory==subcategory)
        if search:
            escaped=search.replace('\\','\\\\').replace('%','\\%').replace('_','\\_')
            query=query.where(or_(self.model.name.ilike(f'%{escaped}%',escape='\\'),self.model.subcategory.ilike(f'%{escaped}%',escape='\\')))
        variants=list(self.db.scalars(select(AssetVariant).where(AssetVariant.kind==self.kind)))
        return [self.serialize(item,variants) for item in self.db.scalars(query.order_by(self.model.sort_order,self.model.id))]

    def get(self,item_id: int) -> AssetResponse:
        item=self.db.get(self.model,item_id)
        if item is None or not item.active:
            raise HTTPException(404,detail={'code':'asset_not_found','message':'Active asset not found'})
        variants=list(self.db.scalars(select(AssetVariant).where(AssetVariant.kind==self.kind,AssetVariant.item_id==item_id)))
        return self.serialize(item,variants)

    def configure(self,configuration: OverlayConfiguration) -> dict:
        item=self.get(configuration.item_id)
        # Custom hex colors are deliberately supported; variant metadata remains available.
        return {'item':item,'configuration':configuration,'rendering':'landmark-2d'}


class HairstyleService(AssetCatalogueService):
    def __init__(self,db:Session): super().__init__(db,'hairstyles')


class GroomingService(AssetCatalogueService):
    def __init__(self,db:Session): super().__init__(db,'grooming')


class EyewearService(AssetCatalogueService):
    def __init__(self,db:Session): super().__init__(db,'eyewear')


class AccessoryService(AssetCatalogueService):
    def __init__(self,db:Session): super().__init__(db,'accessories')
