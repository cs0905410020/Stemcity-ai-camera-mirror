from sqlalchemy import select
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.models.entities import SavedOutfit,OutfitComparison
from app.schemas.assistant import LookConfiguration
from app.services.virtual_tryon.catalogue import ClothingCatalogueService,GarmentConfigurationService
from app.services.assets.catalogue import AssetCatalogueService


def require_record(db:Session,model,key:int):
    item=db.get(model,key)
    if item is None:raise HTTPException(404,detail='Saved configuration not found')
    return item


class OutfitService:
    def __init__(self,db:Session):self.db=db
    def list(self)->list[SavedOutfit]:return list(self.db.scalars(select(SavedOutfit).order_by(SavedOutfit.id)))
    def get(self,key:int)->SavedOutfit:return require_record(self.db,SavedOutfit,key)
    def create(self,name:str,configuration:LookConfiguration,favorite:bool)->SavedOutfit:
        if configuration.clothing:GarmentConfigurationService(ClothingCatalogueService(self.db)).configure(configuration.clothing)
        if configuration.base_clothing:
            base=GarmentConfigurationService(ClothingCatalogueService(self.db)).configure(configuration.base_clothing)
            if base.item.category not in ['shirt','t-shirt']:
                raise HTTPException(422,detail='The base layer must be a shirt or T-shirt')
            if not configuration.clothing or ClothingCatalogueService(self.db).get(configuration.clothing.clothing_id).category not in ['blazer','jacket']:
                raise HTTPException(422,detail='A base layer requires a blazer or jacket outer layer')
        slots=set()
        for overlay in configuration.overlays:
            entry=AssetCatalogueService(self.db,overlay.kind).configure(overlay)
            slot=entry['item'].rendering_config.slot
            if slot in slots:raise HTTPException(422,detail='Only one item per overlay slot is supported')
            slots.add(slot)
        item=SavedOutfit(name=name,configuration=configuration.model_dump(),is_favorite=favorite)
        self.db.add(item);self.db.commit();self.db.refresh(item);return item
    def update(self,key:int,values:dict)->SavedOutfit:
        item=self.get(key)
        for field,value in values.items():setattr(item,field,value)
        self.db.commit();self.db.refresh(item);return item
    def delete(self,key:int)->None:
        item=self.get(key)
        if any(key in comparison.outfit_ids_json for comparison in self.db.scalars(select(OutfitComparison))):raise HTTPException(409,detail='Delete comparisons referencing this outfit first')
        self.db.delete(item);self.db.commit()


class ComparisonService:
    def __init__(self,db:Session):self.db=db
    def list(self)->list[OutfitComparison]:return list(self.db.scalars(select(OutfitComparison)))
    def get(self,key:int)->OutfitComparison:return require_record(self.db,OutfitComparison,key)
    def create(self,values:dict)->OutfitComparison:
        ids=values['outfit_ids_json']
        if len(set(ids))!=len(ids):raise HTTPException(422,detail='Use distinct outfits')
        for key in ids:require_record(self.db,SavedOutfit,key)
        item=OutfitComparison(**values);self.db.add(item);self.db.commit();self.db.refresh(item);return item
    def delete(self,key:int)->None:
        item=self.get(key);self.db.delete(item);self.db.commit()
