from fastapi import APIRouter, Depends, Path
from sqlalchemy.orm import Session
from app.database.base import get_db
from app.schemas.clothing import Category, ClothingResponse, ConfiguredGarment, GarmentConfiguration
from app.services.virtual_tryon.catalogue import ClothingCatalogueService, GarmentConfigurationService
from app.services.virtual_tryon.service import VirtualTryOnService
from app.schemas.assets import OverlayConfiguration,ConfiguredOverlay
from app.services.assets.catalogue import AssetCatalogueService

router = APIRouter(prefix="/api/v1", tags=["clothing"])


def catalogue(db: Session = Depends(get_db)) -> ClothingCatalogueService:
    return ClothingCatalogueService(db)


@router.get("/clothing/categories", response_model=list[Category])
def categories():
    return list(Category)


@router.get("/clothing", response_model=list[ClothingResponse])
def clothing(category: Category | None = None, active: bool = True, service: ClothingCatalogueService = Depends(catalogue)):
    return service.list(category, active)


@router.get("/clothing/{item_id}", response_model=ClothingResponse)
def clothing_item(item_id: int = Path(gt=0), service: ClothingCatalogueService = Depends(catalogue)):
    return service.get(item_id)


@router.post("/tryon/configure",response_model=ConfiguredGarment|ConfiguredOverlay)
def configure(configuration: GarmentConfiguration | OverlayConfiguration, service: ClothingCatalogueService = Depends(catalogue)):
    if isinstance(configuration, OverlayConfiguration):
        return AssetCatalogueService(service.db,configuration.kind).configure(configuration)
    return VirtualTryOnService(GarmentConfigurationService(service)).configure(configuration)
