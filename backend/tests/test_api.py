import base64
import secrets
import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from starlette.websockets import WebSocketDisconnect
from starlette.testclient import WebSocketDenialResponse
from app.main import app
from app.database.base import Base, get_db
from app.models import entities
from app.core.config import Settings
from app.schemas.tracking import Frame
from app.services.tracking import TrackingService, jpeg_dimensions


@pytest.fixture
def client():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    def db():
        with Session(engine) as session:
            yield session
    app.dependency_overrides[get_db] = db
    with TestClient(app,base_url='http://localhost',client=('test-'+secrets.token_hex(8),50000)) as test:
        yield test
    app.dependency_overrides.clear()
    assert app.state.clients == 0, 'WebSocket cleanup leaked a connection slot'
    engine.dispose()


def jpeg(width=64, height=48):
    _, encoded = cv2.imencode('.jpg', np.zeros((height, width, 3), dtype=np.uint8))
    return base64.b64encode(encoded).decode()


def envelope(image=None):
    return {"type": "frame", "frame_id": 1, "timestamp": 1, "image": image or jpeg()}


def test_health_and_settings(client):
    assert client.get('/api/v1/health').json()['status'] == 'ok'
    assert client.get('/api/v1/system/status').json()['frame_storage'] is False
    values = {"show_face": False, "show_pose": True, "tracking_fps": 10}
    assert client.put('/api/v1/settings', json=values).json() == values
    assert client.get('/api/v1/settings').json() == values
    assert client.put('/api/v1/settings', json={**values, "tracking_fps": 99}).status_code == 422


def test_host_boundary(client):
    for path in ['/api/v1/health', '/api/v1/presentation/history', '/assets/clothing/example.png']:
        assert client.get(path, headers={'host': 'attacker.invalid:8000'}).status_code == 400
    assert client.get('/api/v1/health', headers={'host': '127.0.0.1:8000'}).status_code == 200
    assert client.get('/api/v1/health', headers={'host': 'localhost:8000'}).status_code == 200
    with pytest.raises(WebSocketDenialResponse) as error:
        with client.websocket_connect('ws://attacker.invalid/ws/tracking'):
            pass
    assert error.value.status_code == 400


def test_cors(client):
    assert client.get('/api/v1/health', headers={"origin": "http://evil.example"}).headers.get('access-control-allow-origin') is None
    assert client.get('/api/v1/health', headers={"origin": "http://localhost:4091"}).headers['access-control-allow-origin'] == 'http://localhost:4091'


def test_websocket_origin_denied(client):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect('ws://localhost/ws/tracking', headers={"origin": "http://evil.example"}):
            pass


def test_websocket_validation(client):
    with client.websocket_connect('ws://localhost/ws/tracking', headers={"origin": "http://localhost:4091"}) as ws:
        ws.send_json({"type": "frame", "frame_id": -1})
        with pytest.raises(WebSocketDisconnect) as exc:
            ws.receive_json()
        assert exc.value.code == 1008


def test_websocket_real_pipeline_missing_models(client, tmp_path):
    previous = app.state.tracking_factory
    app.state.tracking_factory = lambda settings: TrackingService(Settings(model_dir=tmp_path))
    try:
        with client.websocket_connect('ws://localhost/ws/tracking', headers={"origin": "http://localhost:4091"}) as ws:
            ws.send_json(envelope())
            response = ws.receive_json()
            assert response['frame_id'] == 1
            assert response['type'] == 'tracking'
            assert response['face'] == response['pose'] == []
            assert response['models']['face']['state'] == 'unavailable'
            ws.send_json({**envelope(), "frame_id": 2, "image": "!!!!"})
            assert ws.receive_json()['type'] == 'error'
    finally:
        app.state.tracking_factory = previous


def test_jpeg_bounds(tmp_path):
    assert jpeg_dimensions(base64.b64decode(jpeg())) == (64, 48)
    service = TrackingService(Settings(model_dir=tmp_path))
    with pytest.raises(ValueError, match='limit'):
        service.process(Frame(**envelope(jpeg(1000, 1000))))
    with pytest.raises(ValueError):
        jpeg_dimensions(b'not a jpeg')
    with pytest.raises(ValueError):
        jpeg_dimensions(b'\xff\xd8\xff\xff\xff\xff')
    with pytest.raises(ValueError):
        jpeg_dimensions(b'\xff\xd8\xff\xc0\x00\x02')


def test_real_mediapipe_blank_frame():
    service = TrackingService(Settings())
    if not service.face.path.is_file() or not service.body.path.is_file():
        pytest.skip('Install official models to run native inference smoke test')
    try:
        result = service.process(Frame(**envelope()))
        assert result.models['face'].state == result.models['pose'].state == 'ready'
        assert result.face == result.pose == []
        segmented = service.process(Frame(**{**envelope(), "timestamp": 2, "segmentation": True}))
        assert segmented.models['pose'].state == 'ready'
        assert segmented.segmentation is None  # No invented mask for a blank image.
    finally:
        service.close()
