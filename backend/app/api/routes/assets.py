from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session
from app.database.base import get_db
from app.schemas.assets import AssetResponse
from app.services.assets.catalogue import AssetCatalogueService

router=APIRouter(prefix='/api/v1',tags=['face assets'])


def register(kind):
    # Each route closes over a fixed, trusted table name; no SQL identifiers from input.
    def listing(category: str | None=Query(default=None,max_length=60),subcategory: str | None=Query(default=None,max_length=80),active: bool=True,search: str | None=Query(default=None,max_length=100),db:Session=Depends(get_db)):
        return AssetCatalogueService(db,kind).list(category,subcategory,active,search)
    def detail(item_id:int=Path(gt=0),db:Session=Depends(get_db)):
        return AssetCatalogueService(db,kind).get(item_id)
    router.add_api_route(f'/{kind}',listing,methods=['GET'],response_model=list[AssetResponse],name=f'list_{kind}')
    router.add_api_route(f'/{kind}/{{item_id}}',detail,methods=['GET'],response_model=AssetResponse,name=f'get_{kind}')


for kind in ['hairstyles','grooming','eyewear','accessories']:
    register(kind)
