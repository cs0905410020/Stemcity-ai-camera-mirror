from types import SimpleNamespace
import pytest
from test_api import client
from app.models.entities import ClothingItem
from app.schemas.clothing import COLORS, PATTERNS
from app.database.base import get_db
from app.main import app
from app.services.body_tracking.primary import PrimaryPersonSelector

ANCHORS = {key: {"x": x, "y": y} for key, x, y in [("right_shoulder", .3, .2), ("left_shoulder", .7, .2), ("right_hip", .34, .87), ("left_hip", .66, .87)]}


@pytest.fixture
def catalogue(client):
    generator = app.dependency_overrides[get_db]()
    db = next(generator)
    for i, category in enumerate(['shirt', 't-shirt', 'blazer', 'jacket']):
        db.add(ClothingItem(id=i+1, name=f'Sample {category}', category=category, asset_path=f'/assets/clothing/{category}.png',
            thumbnail_path=f'/assets/clothing/{category}-thumb.png', mask_path=f'/assets/clothing/{category}-mask.png',
            colors=COLORS, patterns=PATTERNS, anchors=ANCHORS, active=True))
    db.add(ClothingItem(id=10, name='Inactive', category='shirt', asset_path='/assets/clothing/shirt.png',
        colors=COLORS, patterns=PATTERNS, anchors=ANCHORS, active=False))
    db.commit()
    yield client
    generator.close()


def test_catalogue_categories_filtering(catalogue):
    assert len(catalogue.get('/api/v1/clothing').json()) == 4
    assert len(catalogue.get('/api/v1/clothing?category=blazer').json()) == 1
    assert len(catalogue.get('/api/v1/clothing?active=false').json()) == 1
    assert catalogue.get('/api/v1/clothing?category=hat').status_code == 422
    assert catalogue.get('/api/v1/clothing/categories').json() == ['shirt', 't-shirt', 'blazer', 'jacket']
    assert catalogue.get('/api/v1/clothing/1').json()['anchors'] == ANCHORS
    assert catalogue.get('/api/v1/clothing/10').status_code == 404
    assert catalogue.get('/api/v1/clothing/999').json()['detail']['code'] == 'garment_not_found'


def test_configure_and_variants(catalogue):
    for color in COLORS:
        for pattern in PATTERNS:
            response = catalogue.post('/api/v1/tryon/configure', json={"clothing_id": 1, "color": color, "pattern": pattern})
            assert response.status_code == 200
            assert response.json()['rendering'] == 'landmark-2d'
    assert catalogue.post('/api/v1/tryon/configure', json={"clothing_id": 1, "width": 2}).status_code == 422
    assert catalogue.post('/api/v1/tryon/configure', json={"clothing_id": 1, "color": "Purple"}).status_code == 422
    assert catalogue.post('/api/v1/tryon/configure', json={"clothing_id": 1, "offset": {"x": 1}}).status_code == 422
    assert catalogue.post('/api/v1/tryon/configure', json={"clothing_id": 999}).status_code == 404
    assert catalogue.post('/api/v1/tryon/configure', json={"clothing_id": 1, "save_frame": True}).status_code == 422


def test_static_asset(catalogue):
    response = catalogue.get('/assets/clothing/shirt.png', headers={"origin": "http://localhost:4091"})
    assert response.status_code == 200
    assert response.content.startswith(b'\x89PNG')
    assert response.headers['access-control-allow-origin'] == 'http://localhost:4091'
    assert catalogue.get('/assets/../app/main.py').status_code == 404


def pose(x):
    return [SimpleNamespace(x=x + (.1 if i in (11, 23) else -.1), y=.5, visibility=.9) for i in range(33)]


def test_primary_continuity_and_recovery():
    selector = PrimaryPersonSelector()
    assert selector.select([pose(.48), pose(.85)], 0) == 0
    assert selector.select([pose(.85), pose(.50)], 100) == 1  # Model ordering changed.
    assert selector.generation == 1
    assert selector.select([pose(.9)], 200) is None  # No immediate bystander jump.
    assert selector.select([], 300) is None
    assert selector.select([pose(.9)], 1300) == 0  # Timed-out primary can be reacquired.
    assert selector.generation == 2


def test_partial_body_keeps_visible_tracking():
    points = pose(.5)
    points[23].visibility = points[24].visibility = .1
    assert PrimaryPersonSelector().select([points], 0) == 0
