"""Capture final validation commands, exit codes, durations and logs."""
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

if __name__=='__main__':
    root=Path(__file__).resolve().parents[2];raw=root/'reports/testing/raw'
    commands=[('typescript',root/'frontend',[shutil.which('npm.cmd') or 'npm','run','typecheck']),('eslint',root/'frontend',[shutil.which('npm.cmd') or 'npm','run','lint']),('production-build',root/'frontend',[shutil.which('npm.cmd') or 'npm','run','build']),('python-correctness-lint',root/'backend',[sys.executable,'-m','ruff','check','app','scripts','tests','--select','E9,F63,F7,F82']),('python-compile',root/'backend',[sys.executable,'-m','compileall','-q','app','scripts','tests']),('python-dependency-consistency',root/'backend',[sys.executable,'-m','pip','check'])]
    cases=[]
    for name,cwd,command in commands:
        start=time.perf_counter();result=subprocess.run(command,cwd=cwd,capture_output=True,timeout=240)
        (raw/f'{name}.log').write_bytes(result.stdout+b'\n'+result.stderr)
        cases.append({'id':'CHECK-'+name,'module':'Build and static validation','feature':name,'description':' '.join(command[1:]),'expected':'Command exits 0','actual':f'Exit code {result.returncode}; see raw/{name}.log','status':'Passed' if result.returncode==0 else 'Failed','duration_seconds':time.perf_counter()-start,'severity':'High' if result.returncode else None,'error_details':None if result.returncode==0 else result.stderr.decode(errors='replace'),'fix_reference':None,'retest_result':'Passed' if result.returncode==0 else 'Failed'})
        (raw/'checks.json').write_text(json.dumps(cases,indent=2),encoding='utf-8')
        print(f'{name}: {result.returncode}',flush=True)
    if any(c['status']=='Failed' for c in cases):raise SystemExit(1)
