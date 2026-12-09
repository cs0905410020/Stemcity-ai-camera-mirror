"""Prove new regressions fail on the immutable pre-QA source in a temp copy."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

BASELINE='f1a084d54f108069e10e5df8396d7e3312e6f2be'
if __name__=='__main__':
    root=Path(__file__).resolve().parents[2]
    files=['app/main.py','app/core/config.py','app/services/outfits.py','app/services/virtual_tryon/jobs.py','app/services/presentation/sessions.py']
    with tempfile.TemporaryDirectory(prefix='stemcity-preimage-') as temporary:
        target=Path(temporary);backend=target/'backend';backend.mkdir()
        for name in ['app','tests','scripts']:
            shutil.copytree(root/'backend'/name,backend/name,ignore=shutil.ignore_patterns('__pycache__'))
        shutil.copytree(root/'shared',target/'shared')
        for name in files:
            content=subprocess.run(['git','show',f'{BASELINE}:backend/{name}'],cwd=root,capture_output=True,check=True).stdout
            (backend/name).write_bytes(content)
        report=root/'reports/testing/raw/backend-preimage.xml'
        tests=['tests/test_api.py::test_host_boundary','tests/test_phase6.py::test_saved_base_layer_availability_and_category','tests/test_ai_tryon.py::test_release_failure_cleans_inputs_and_keeps_worker_available','tests/test_presentation.py::test_database_failure_allows_report_retry']
        result=subprocess.run([sys.executable,'-m','pytest','-q',*tests,f'--junitxml={report}'],cwd=backend,env={**os.environ,'MIRROR_DATABASE_URL':'sqlite://','MIRROR_AI_ENABLED':'false'},capture_output=True,text=True,timeout=90,encoding='utf-8',errors='replace')
        (root/'reports/testing/raw/backend-preimage.log').write_text(result.stdout+'\n'+result.stderr,encoding='utf-8')
        print(json.dumps({'baseline':BASELINE,'pytest_exit_code':result.returncode,'scope':'4 regression cases against a temporary pre-QA source copy; expected failures, not final suite failures'}))
        if result.returncode!=1:raise SystemExit('Expected regression failures were not reproduced; inspect evidence')
