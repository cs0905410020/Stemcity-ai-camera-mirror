from typing import Literal
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,ConfigDict,Field
from sqlalchemy.orm import Session
from app.database.base import get_db
from app.schemas.assistant import LookConfiguration
from app.services.outfits import OutfitService,ComparisonService

router=APIRouter(prefix='/api/v1',tags=['outfits'])


class OutfitWrite(BaseModel):
    model_config=ConfigDict(extra='forbid')
    name:str=Field(min_length=1,max_length=120)
    configuration:LookConfiguration
    is_favorite:bool=False
    storage_consent:Literal[True]


class OutfitPatch(BaseModel):
    model_config=ConfigDict(extra='forbid')
    name:str|None=Field(default=None,min_length=1,max_length=120)
    is_favorite:bool|None=None


class ComparisonWrite(BaseModel):
    model_config=ConfigDict(extra='forbid')
    name:str=Field(min_length=1,max_length=120)
    outfit_ids_json:list[int]=Field(min_length=2,max_length=4)
    comparison_mode:Literal['side','grid','slider']='side'
    storage_consent:Literal[True]



def outfit_service(db:Session=Depends(get_db))->OutfitService:return OutfitService(db)
def comparison_service(db:Session=Depends(get_db))->ComparisonService:return ComparisonService(db)


@router.get('/outfits')
def list_outfits(service:OutfitService=Depends(outfit_service)):return service.list()


@router.post('/outfits',status_code=201)
def create_outfit(body:OutfitWrite,service:OutfitService=Depends(outfit_service)):
    return service.create(body.name,body.configuration,body.is_favorite)


@router.get('/outfits/{item_id}')
def get_outfit(item_id:int,service:OutfitService=Depends(outfit_service)):return service.get(item_id)


@router.patch('/outfits/{item_id}')
def patch_outfit(item_id:int,body:OutfitPatch,service:OutfitService=Depends(outfit_service)):
    return service.update(item_id,body.model_dump(exclude_none=True))


@router.delete('/outfits/{item_id}')
def delete_outfit(item_id:int,confirm:bool=False,service:OutfitService=Depends(outfit_service)):
    if not confirm:raise HTTPException(409,detail='Permanent deletion requires confirm=true')
    service.delete(item_id);return {'deleted':item_id}


@router.get('/comparisons')
def list_comparisons(service:ComparisonService=Depends(comparison_service)):return service.list()


@router.post('/comparisons',status_code=201)
def create_comparison(body:ComparisonWrite,service:ComparisonService=Depends(comparison_service)):
    return service.create(body.model_dump(exclude={'storage_consent'}))


@router.get('/comparisons/{item_id}')
def get_comparison(item_id:int,service:ComparisonService=Depends(comparison_service)):return service.get(item_id)


@router.delete('/comparisons/{item_id}')
def delete_comparison(item_id:int,confirm:bool=False,service:ComparisonService=Depends(comparison_service)):
    if not confirm:raise HTTPException(409,detail='Permanent deletion requires confirm=true')
    service.delete(item_id);return {'deleted':item_id}
