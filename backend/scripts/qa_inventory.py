"""Read-only source/API inventory and bounded checks against the disposable QA server."""
import ast
import importlib.metadata
import json
import platform
import re
import sys
import time
from pathlib import Path
import httpx
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.main import app
from app.database.base import Base

def main():
    root=Path(__file__).resolve().parents[2];output=root/'reports/testing/raw'
    inventory={'platform':platform.platform(),'python':sys.version,'packages':{},'pages':[],'frontend_modules':{},'backend_modules':{},'tables':list(Base.metadata.tables),'routes':[],'models':[]}
    for name in ['fastapi','starlette','uvicorn','mediapipe','opencv-contrib-python','numpy','sqlalchemy','pydantic','pytest']:
        inventory['packages'][name]=importlib.metadata.version(name)
    for path in (root/'frontend/src').rglob('*'):
        if path.suffix not in ['.ts','.tsx'] or '.test.' in path.name:continue
        relative=str(path.relative_to(root));inventory['frontend_modules'][relative]=re.findall(r'export (?:async )?(?:function|class|const|interface|type) (\w+)',path.read_text(encoding='utf-8'))
        if path.name=='page.tsx':inventory['pages'].append(relative)
    for path in (root/'backend/app').rglob('*.py'):
        tree=ast.parse(path.read_text(encoding='utf-8'))
        inventory['backend_modules'][str(path.relative_to(root))]=[node.name for node in tree.body if isinstance(node,(ast.ClassDef,ast.FunctionDef,ast.AsyncFunctionDef))]
    for path in (root/'backend/models').glob('*.task'):inventory['models'].append({'name':path.name,'bytes':path.stat().st_size})
    for path,operations in app.openapi()['paths'].items():
        for method,operation in operations.items():
            inventory['routes'].append({'path':path,'methods':[method.upper()],'name':operation.get('operationId','')})
    inventory['websockets']=['/ws/tracking']
    cases=[]
    def case(name,description,expected,check):
        start=time.perf_counter()
        try:actual=check();status='Passed';error=None
        except Exception as exception:actual=str(exception);status='Failed';error=str(exception)
        cases.append({'id':name,'module':'API runtime','feature':description,'description':description,'expected':expected,'actual':actual,'status':status,'duration_seconds':time.perf_counter()-start,'severity':'High' if status=='Failed' else None,'error_details':error,'fix_reference':None,'retest_result':None})
    with httpx.Client(base_url='http://127.0.0.1:8011',timeout=30) as client:
        def read(path,status=200):
            response=client.get(path);assert response.status_code==status,(path,response.status_code);return response.json()
        for index,path in enumerate(['/api/v1/health','/api/v1/system/status','/api/v1/settings','/api/v1/clothing','/api/v1/clothing/categories','/api/v1/hairstyles','/api/v1/grooming','/api/v1/eyewear','/api/v1/accessories','/api/v1/outfits','/api/v1/comparisons','/api/v1/assistant/providers','/api/v1/assistant/settings','/api/v1/presentation/history','/api/v1/presentation/sessions','/api/v1/ai/providers','/api/v1/ai/models','/api/v1/ai/hardware']):
            case(f'API-GET-{index+1:03}',path,'HTTP 200 with decodable JSON',lambda path=path:{'http_status':200,'type':type(read(path)).__name__})
        assets=set()
        for path in ['clothing','hairstyles','grooming','eyewear','accessories']:
            for item in read('/api/v1/'+path):
                for key,value in item.items():
                    if key.endswith('_path') and isinstance(value,str) and value.startswith('/assets/'):assets.add(value)
                configuration=item.get('rendering_config',{})
                if configuration.get('lens_path'):assets.add(configuration['lens_path'])
        def verify_assets():
            for path in sorted(assets):
                response=client.get(path);assert response.status_code==200,(path,response.status_code)
                assert response.headers.get('x-content-type-options')=='nosniff'
            return {'verified_asset_paths':len(assets)}
        case('API-ASSETS-001','Every seeded catalogue asset is available with nosniff','All local catalogue media paths HTTP 200',verify_assets)
        def host():
            response=client.get('/api/v1/presentation/history',headers={'host':'attacker.invalid:8011'});assert response.status_code==400;return {'http_status':response.status_code}
        case('SEC-HOST-HTTP','Untrusted authority rejected on private read','HTTP 400',host)
    (output/'inventory.json').write_text(json.dumps(inventory,indent=2),encoding='utf-8')
    (output/'api-probe.json').write_text(json.dumps(cases,indent=2),encoding='utf-8')
    print(json.dumps({'cases':len(cases),'failed':[x for x in cases if x['status']=='Failed'],'tables':len(inventory['tables']),'routes':len(inventory['routes']),'assets':len(assets)},indent=2))
    if any(x['status']=='Failed' for x in cases):raise SystemExit(1)

if __name__=='__main__':main()
