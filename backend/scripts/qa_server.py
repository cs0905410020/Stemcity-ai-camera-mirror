"""Disposable QA database. Never starts against the developer's mirror.db."""
import os
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

if __name__ == '__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8000);args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory(prefix='stemcity-qa-') as temporary:
        environment={**os.environ,'MIRROR_DATABASE_URL':f'sqlite:///{Path(temporary).as_posix()}/qa.db','MIRROR_AI_TEMP_DIR':str(Path(temporary)/'ai'),'MIRROR_AI_ENABLED':'false','MIRROR_WHISPER_ENABLED':'false','MIRROR_LOCAL_TTS_ENABLED':'false'}
        subprocess.run([sys.executable,'-m','alembic','upgrade','head'],cwd=root,env=environment,check=True)
        for script in ['create_sample_clothing.py','seed_face_assets.py']:
            subprocess.run([sys.executable,str(root/'scripts'/script)],cwd=root,env=environment,check=True)
        subprocess.run([sys.executable,'-m','uvicorn','app.main:app','--host','127.0.0.1','--port',str(args.port),'--ws-max-size','450000','--ws-max-queue','1'],cwd=root,env=environment,check=True)
