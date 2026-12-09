"""Non-destructive QA regressions: disposable DB/assets, no real user media."""
import importlib.util
from pathlib import Path
import pytest
from sqlalchemy import create_engine,select,func
from sqlalchemy.orm import Session,sessionmaker
from sqlalchemy.pool import StaticPool
from app.database.base import Base
from app.models.entities import ClothingItem,Hairstyle,Accessory
from test_api import client,envelope
from starlette.websockets import WebSocketDisconnect


def test_seeders_are_idempotent_and_generate_valid_assets(tmp_path):
    engine=create_engine('sqlite://',poolclass=StaticPool,connect_args={'check_same_thread':False})
    Base.metadata.create_all(engine)
    scripts=Path(__file__).resolve().parents[1]/'scripts'
    for filename in ['create_sample_clothing.py','seed_face_assets.py']:
        spec=importlib.util.spec_from_file_location(filename[:-3],scripts/filename)
        module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        module.ROOT=tmp_path;module.SessionLocal=sessionmaker(bind=engine)
        module.seed();module.seed()
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(ClothingItem))==4
        assert db.scalar(select(func.count()).select_from(Hairstyle))>0
        assert db.scalar(select(func.count()).select_from(Accessory))>0
        for row in db.scalars(select(ClothingItem)):
            assert (tmp_path/row.asset_path.lstrip('/')).is_file()
    engine.dispose()


def test_websocket_rejects_replayed_frame_ids(client,tmp_path):
    from app.main import app
    from app.core.config import Settings
    from app.services.tracking import TrackingService
    old=app.state.tracking_factory
    app.state.tracking_factory=lambda _:TrackingService(Settings(model_dir=tmp_path))
    try:
        with client.websocket_connect('ws://localhost/ws/tracking',headers={'origin':'http://localhost:4091'}) as ws:
            ws.send_json(envelope());assert ws.receive_json()['frame_id']==1
            ws.send_json(envelope())
            with pytest.raises(WebSocketDisconnect) as error:ws.receive_json()
            assert error.value.code==1008
    finally:app.state.tracking_factory=old


def test_rate_limit_is_bounded_and_origin_rejection_precedes_writes(client):
    for _ in range(120):
        assert client.post('/api/v1/assistant/command',json={'intent':'toggle_camera','parameters':{'enabled':False}}).status_code==200
    assert client.post('/api/v1/assistant/command',json={'intent':'toggle_camera','parameters':{'enabled':False}}).status_code==429
    assert client.post('/api/v1/assistant/command',headers={'origin':'https://untrusted.invalid'},json={}).status_code==403
