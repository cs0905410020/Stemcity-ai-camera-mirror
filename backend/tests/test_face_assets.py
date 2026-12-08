from pathlib import Path
from types import SimpleNamespace
import pytest
from test_api import client
from app.database.base import get_db
from app.main import app
from app.models.entities import Hairstyle,GroomingItem,Eyewear,Accessory,AssetVariant
from app.schemas.assets import AssetResponse,validate_asset_path
from app.services.face_tracking.geometry import FaceGeometryService
from app.services.metrics import ProcessMetrics
from app.services.face_tracking.service import FaceTrackingService


@pytest.fixture
def face_catalogue(client):
    generator=app.dependency_overrides[get_db]();db=next(generator)
    for kind,model,target,slot in [('hairstyles',Hairstyle,'hair','hair'),('grooming',GroomingItem,'beard','beard'),('eyewear',Eyewear,'eyewear','eyewear'),('accessories',Accessory,'head','headwear')]:
        for i in range(2):
            item=model(id=i+1,name='Original style' if i==0 else 'Inactive style',category='Sample',subcategory='Short',asset_path='/assets/face/sample.svg',thumbnail_path='/assets/face/sample.svg',anchor_config={'target':target},transform_config={},rendering_config={'slot':slot,'order':50},colors=['#17191c'],active=i==0)
            db.add(item)
        db.add(AssetVariant(kind=kind,item_id=1,name='Original',properties={'license':'CC0-1.0'}))
    db.commit();yield client;generator.close()


@pytest.mark.parametrize('kind',['hairstyles','grooming','eyewear','accessories'])
def test_catalogue_filters_and_configure(face_catalogue,kind):
    assert len(face_catalogue.get(f'/api/v1/{kind}').json())==1
    assert len(face_catalogue.get(f'/api/v1/{kind}?active=false').json())==1
    assert len(face_catalogue.get(f'/api/v1/{kind}?category=Sample&subcategory=Short&search=Original').json())==1
    assert face_catalogue.get(f'/api/v1/{kind}?search=%25').json()==[]
    assert face_catalogue.get(f'/api/v1/{kind}?category=Missing').json()==[]
    assert face_catalogue.get(f'/api/v1/{kind}/999').status_code==404
    assert face_catalogue.get(f'/api/v1/{kind}/2').status_code==404
    item=face_catalogue.get(f'/api/v1/{kind}/1').json()
    assert item['variants'][0]['license']=='CC0-1.0'
    assert item['kind']==kind
    assert face_catalogue.post('/api/v1/tryon/configure',json={'kind':kind,'item_id':1,'color':'#a12345','lens_opacity':.3}).status_code==200
    assert face_catalogue.post('/api/v1/tryon/configure',json={'kind':kind,'item_id':1,'color':'url(https://example.com)'}).status_code==422
    assert face_catalogue.post('/api/v1/tryon/configure',json={'kind':kind,'item_id':1,'rotation':90}).status_code==422
    assert face_catalogue.post('/api/v1/tryon/configure',json={'kind':kind,'item_id':1,'asset_path':'../../secret'}).status_code==422


def test_local_assets_are_passive_and_accessible(client):
    root=Path(__file__).resolve().parents[1]/'assets'/'face'
    assets=list(root.glob('*.svg'));assert len(assets)>=47
    for path in assets:
        response=client.get(f'/assets/face/{path.name}')
        assert response.status_code==200,(path,response.text)
        assert 'nosniff'==response.headers['x-content-type-options']
    assert client.get('/assets/../app/main.py').status_code==404
    assert client.get('/assets/face/file.exe').status_code==404


def test_asset_urls_reject_remote_and_traversal():
    for path in ['https://example.com/image.svg','/assets/../app/main.py','/assets/x.svg?remote=1','/assets/x.html','/assets//x.svg']:
        with pytest.raises(ValueError):validate_asset_path(path)
    assert validate_asset_path('/assets/face/short.svg')=='/assets/face/short.svg'


def test_geometry_reuses_landmarks_without_ear_claims():
    service=FaceGeometryService();assert service.calculate([],640,480) is None
    points=[SimpleNamespace(x=.4+i*.0001,y=.5+i*.0002,z=0) for i in range(478)]
    data=service.calculate(points,640,480)
    assert data['face_width_px']>0
    assert data['ear_anchors_available'] is False
    assert data['anchors']['nose_bridge']['x']==points[168].x


def test_metrics_are_measured_and_first_cpu_is_null():
    service=ProcessMetrics();data=service.sample()
    assert data['backend_cpu_percent'] is None
    assert data['system_cpu_percent'] is None
    assert data['backend_memory_mb']>0
    assert data['system_memory_used_mb']>0


def test_optional_gpu_delegate_falls_back_to_cpu_without_another_feature_model(tmp_path):
    import mediapipe as mp
    service=FaceTrackingService(tmp_path,delegate='GPU');calls=[]
    def factory(base):
        calls.append(base.delegate)
        if base.delegate==mp.tasks.BaseOptions.Delegate.GPU:raise RuntimeError('GPU unavailable in test')
        return object()
    service.initialize(factory)
    assert len(calls)==2
    assert service.status.state=='ready'
    assert service.status.detail=='GPU unavailable; using CPU.'
