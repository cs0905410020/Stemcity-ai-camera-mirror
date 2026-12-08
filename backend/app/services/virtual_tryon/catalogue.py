from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import ClothingItem
from app.schemas.clothing import Category, ConfiguredGarment, GarmentConfiguration


class ClothingCatalogueService:
    def __init__(self, db: Session):
        self.db = db

    def list(self, category: Category | None = None, active: bool = True) -> list[ClothingItem]:
        query = select(ClothingItem).where(ClothingItem.active == active).order_by(ClothingItem.id)
        if category:
            query = query.where(ClothingItem.category == category.value)
        return list(self.db.scalars(query))

    def get(self, item_id: int) -> ClothingItem:
        item = self.db.get(ClothingItem, item_id)
        if item is None or not item.active:
            raise HTTPException(404, detail={"code": "garment_not_found", "message": "Active garment not found"})
        return item


class GarmentConfigurationService:
    def __init__(self, catalogue: ClothingCatalogueService):
        self.catalogue = catalogue

    def configure(self, configuration: GarmentConfiguration) -> ConfiguredGarment:
        item = self.catalogue.get(configuration.clothing_id)
        if configuration.color not in item.colors or configuration.pattern not in item.patterns:
            raise HTTPException(422, detail={"code": "unsupported_variant", "message": "This color or pattern is unavailable for the garment"})
        return ConfiguredGarment(item=item, configuration=configuration)
