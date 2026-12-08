import os
import subprocess
import sys
from pathlib import Path
from sqlalchemy import create_engine, inspect, text


def test_upgrade_preserves_original_clothing_and_adds_only_metadata(tmp_path):
    root = Path(__file__).resolve().parents[1]
    url = f"sqlite:///{(tmp_path / 'migration.db').as_posix()}"
    environment = {**os.environ, 'MIRROR_DATABASE_URL': url}
    def migrate(revision):
        subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', revision], cwd=root, env=environment, check=True, capture_output=True)
    migrate('0001')
    engine = create_engine(url)
    with engine.begin() as db:
        db.execute(text("INSERT INTO clothing_items (id,name,category,asset_path) VALUES (99,'Original','shirt','/assets/old.png')"))
        db.execute(text("INSERT INTO hairstyles (id,name,asset_path) VALUES (91,'Original hair','/assets/old-hair.png')"))
        db.execute(text("INSERT INTO accessories (id,name,asset_path) VALUES (92,'Original accessory','/assets/old-accessory.png')"))
    migrate('head')
    with engine.connect() as db:
        row = db.execute(text('SELECT id,name,asset_path,default_scale FROM clothing_items WHERE id=99')).one()
        assert tuple(row) == (99, 'Original', '/assets/old.png', 1)
        assert db.execute(text('SELECT name FROM hairstyles WHERE id=91')).scalar()=='Original hair'
        assert db.execute(text('SELECT active FROM hairstyles WHERE id=91')).scalar()==0
        assert db.execute(text('SELECT name FROM accessories WHERE id=92')).scalar()=='Original accessory'
    columns = {column['name'] for column in inspect(engine).get_columns('clothing_items')}
    assert {'anchors','colors','patterns','mask_path','thumbnail_path','position_offset','active'}.issubset(columns)
    assert len(inspect(engine).get_table_names()) == 18  # Phase 8 adds manufacturer size charts; media/jobs remain temporary.
    engine.dispose()
