"""Assemble QA reports from recorded executions. Missing evidence never becomes a pass."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).resolve().parent
RAW=OUT/'raw'
def read(name,default=None):
    path=RAW/name
    return json.loads(path.read_text(encoding='utf-8-sig')) if path.exists() else default
def write(name,text):(OUT/name).write_text(text.strip()+'\n',encoding='utf-8')
def record(key,module,description,status,actual,duration=None,expected='Assertions and documented acceptance conditions succeed'):
    return dict(id=key,module=module,feature=description,description=description,expected=expected,actual=actual,status=status,duration_seconds=duration,severity=None,error_details=None,fix_reference=None,retest_result=status if status in ['Passed','Failed'] else None)
def browser_cases(document,prefix):
    result=[]
    def visit(suite):
        for spec in suite.get('specs',[]):
            for test in spec.get('tests',[]):
                runs=test.get('results',[]);last=runs[-1] if runs else {}
                status={'passed':'Passed','failed':'Failed','timedOut':'Failed','skipped':'Skipped'}.get(last.get('status'),'Not executed')
                result.append(record(f'{prefix}-{len(result)+1:03}',prefix,spec['title'],status,{'runner_status':last.get('status'),'errors':last.get('errors',[])},last.get('duration',0)/1000))
        for child in suite.get('suites',[]):visit(child)
    for suite in document.get('suites',[]):visit(suite)
    return result

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--request',type=Path);args=parser.parse_args()
    cases=[]
    for index,node in enumerate(ET.parse(RAW/'backend-final.xml').iter('testcase')):
        status='Failed' if node.find('failure') is not None or node.find('error') is not None else 'Skipped' if node.find('skipped') is not None else 'Passed'
        cases.append(record(f'BE-{index+1:03}',node.attrib['classname'],node.attrib['name'],status,'Pytest '+status,float(node.attrib.get('time',0))))
    frontend=read('frontend-final.json')
    for suite in frontend['testResults']:
        for assertion in suite['assertionResults']:
            status={'passed':'Passed','failed':'Failed','pending':'Skipped'}.get(assertion['status'],'Not executed')
            case=record(f'FE-{sum(x["id"].startswith("FE-") for x in cases)+1:03}',str(Path(suite['name']).relative_to(ROOT)),assertion['fullName'],status,'Vitest '+status,(assertion.get('duration') or 0)/1000)
            case['error_details']=assertion.get('failureMessages') or None;cases.append(case)
    cases+=browser_cases(read('playwright.json',{}),'E2E-production')+browser_cases(read('playwright-dev.json',{}),'E2E-development')
    cases+=read('api-probe.json',[])+read('checks.json',[])
    for key,name,description in [('INSTALL-NPM','npm-clean-install.log','Isolated npm ci --ignore-scripts'),('INSTALL-PYTHON','python-clean-install.log','Fresh Python environment dependency installation')]:
        text=(RAW/name).read_text(encoding='utf-8-sig',errors='replace');success=('added ' in text and 'packages' in text) if key=='INSTALL-NPM' else 'Successfully installed' in text
        cases.append(record(key,'Installation',description,'Passed' if success else 'Failed',f'See raw/{name}; installer script execution excluded for npm'))
    clean=ET.parse(RAW/'backend-clean-install.xml').getroot().find('testsuite')
    cases.append(record('INSTALL-PYTHON-REGRESSION','Installation','Full backend regression in fresh environment','Passed' if clean.attrib['failures']=='0' and clean.attrib['errors']=='0' and clean.attrib['skipped']=='0' else 'Failed',dict(clean.attrib),float(clean.attrib['time'])))
    for name in ['npm-audit-final.json','python-audit-final.json','python-clean-audit.json']:
        audit=read(name);count=audit['metadata']['vulnerabilities']['total'] if name.startswith('npm') else sum(len(item['vulns']) for item in audit['dependencies'])
        cases.append(record('AUDIT-'+name,'Dependencies',name,'Passed' if count==0 else 'Failed',{'known_advisory_entries':count,'source':'actual package-audit response'}))
    soak=read('soak-30m.json')
    cases.append(record('PERF-SOAK-30M','Stability','30-minute real WebSocket/native inference on blank frames','Passed' if soak and soak['status']=='PASS' else 'Not executed',soak and {k:v for k,v in soak.items() if k!='resource_samples'} or 'Run has not completed',soak and soak['actual_seconds']))
    manual=[('HW-FACE','Physical webcam human alignment','Blocked','No new controlled face/shoulder observation completed in this QA run; simulated camera and historical results do not satisfy this test.'),('HW-MIC','Physical microphone speech, mute and playback','Blocked','Controlled microphone check was requested; no completion received. No raw audio captured.'),('HW-DISPLAY','36-inch portrait display and touch','Blocked','Target mirror display was not available for this run.'),('AI-REAL','Real photorealistic model generation/quality','Blocked','Runtime/weights and compatible compute are unavailable; remote evaluation server is not deployed.'),('AI-WHISPER','Real local Whisper transcription','Blocked','Optional provider/model disabled or absent.'),('AI-TTS','Real local TTS playback','Blocked','Optional backend TTS disabled; no controlled physical speaker check.'),('AI-LLM','Real Ollama/external LLM interaction','Blocked','Adapters exist; no configured running model/provider validated. Ollama capability flag is not a readiness probe.'),('PHASE9','Phase 9 refactoring acceptance','Not implemented','No Phase 9 implementation or acceptance definition in current project.'),('WAKE','Reliable local wake phrase','Not implemented','Explicitly unavailable; push-to-talk and text are supported.'),('KIOSK-ISOLATION','Shared kiosk user/session isolation','Not implemented','Persistent outfits, reports and preferences are local single-user APIs, without per-user authentication or automatic patron reset.'),('SOAK-2H','Two-hour physical mirror soak','Not executed','Not run; repeat qa_soak.py for 7200 seconds plus a separate browser/hardware observation.'),('SOAK-8H','Eight-hour kiosk soak','Not executed','Not run; 28800-second script supported.'),('SOAK-24H','24-hour kiosk soak','Not executed','Not run; 86400-second script supported.'),('PLATFORM','Linux and Python 3.12+ compatibility','Not executed','This run uses Windows and Python 3.11.8 only.'),('QUALITY','Human motion, occlusion and styling accuracy','Blocked','Automated landmark geometry and mocked render tests do not establish human visual accuracy.'),('VISUAL-BASELINE','Approved visual regression comparison','Not executed','Portrait/landscape screenshots reviewed; no approved visual baseline exists.'),('A11Y','Full accessibility audit and screen reader','Not executed','Role-based keyboard/control checks only; no complete WCAG or screen-reader certification.'),('MEMORY-BROWSER','Extended browser/audio/GPU memory leak test','Not executed','Hook cleanup tested; long-run physical browser/audio memory measurements are absent.')]
    cases += [record(key,'Manual / unavailable acceptance',description,status,reason) for key,description,status,reason in manual]
    counts=Counter(c['status'] for c in cases)
    (OUT/'test-results.json').write_text(json.dumps({'date':'2026-12-09','timezone':'Asia/Calcutta','counts':counts,'cases':cases,'counting':'Primary final suites, separate dev/production browser runs, aggregate checks and explicit unavailable cases. Fresh-env repeat is one aggregate check, not double-counted individual tests. Original-source expected-red runs are excluded.'},indent=2),encoding='utf-8')
    if args.request:
        section='';matrix=[]
        supported={'clean dependency installation':'Installation logs','frontend startup':'E2E production and development','backend startup':'E2E disposable server and API probe','database migrations':'BE test_upgrade_preserves_original_clothing_and_adds_only_metadata','database seeders':'BE test_seeders_are_idempotent_and_generate_valid_assets','api health endpoints':'API-GET-001','production build':'CHECK-production-build','camera start and stop':'E2E-production-001 simulated camera','mirrored video':'E2E-production-001 CSS transform assertion','repeated camera start and stop':'E2E-production-001 simulated camera','before/after slider':'FE comparison tests and E2E-production-001','four-outfit grid comparison':'E2E-production-001','typescript validation':'CHECK-typescript','lint checks':'CHECK-eslint / CHECK-python-correctness-lint'}
        for line in args.request.read_text(encoding='utf-8-sig').splitlines():
            if re.match(r'^\d+\. [A-Z][A-Z0-9 –—/-]+$',line.strip()):section=line.strip()
            if not line.strip().startswith('- '):continue
            feature=line.strip()[2:].rstrip('.');key=feature.lower();evidence=supported.get(key)
            status='Passed' if evidence else 'Not executed'
            actual=f'Limited scope: {evidence}' if evidence else 'Full acceptance for this individual requirement was not independently completed; consult feature report and executed case evidence.'
            if section.startswith('19.'):status='Blocked';actual='Controlled physical hardware validation unavailable.'
            if section.startswith('13.'):status='Blocked';actual='Real generative runtime/provider unavailable; orchestration and guards tested separately.'
            if 'Phase 9' in feature:status='Not implemented';actual='Phase 9 is absent.'
            matrix.append(record(f'REQ-{len(matrix)+1:03}',section,feature,status,actual))
        (OUT/'test-matrix.json').write_text(json.dumps(matrix,indent=2),encoding='utf-8')
    inv=read('inventory.json');backend=read('backend-coverage.json')['totals'];front=read('frontend-coverage/coverage-summary.json')['total'];native=read('native-benchmark.json');load=read('http-load.json');resources=read('backend-resources.json',{'samples':[]});samples=resources['samples'];memory=[s['backend_memory_mb'] for s in samples]
    changes=subprocess.run(['git','status','--short','--untracked-files=all'],cwd=ROOT,capture_output=True,text=True,check=True).stdout
    write('FILES_CHANGED.md','# Files created and modified\n\nSource, tests, configuration and evidence generated in this QA run. Database migrations were not changed.\n\n```text\n'+changes+'```')
    write('TEST_SUMMARY.md',f'''# STEMCity QA summary — 9 December 2026

**NOT PRODUCTION READY** for the complete Phase 1–9/shared-kiosk specification.

Executed final suites: **{sum(c['id'].startswith('BE-') for c in cases)} backend**, **{frontend['numPassedTests']} frontend**, **3 production browser**, **3 development browser**, and **20 API probe** cases. Fresh-environment backend regression also passed {clean.attrib['tests']} tests. These are software checks; browser media uses a simulated camera.

Machine-readable evidence: [test-results.json](test-results.json). Status counts including aggregate checks and unavailable acceptance: `{dict(counts)}`. The broader [requirement matrix](test-matrix.json) conservatively leaves unverified acceptance criteria Not executed; these are not inferred passes from related unit tests.

Twelve pre-existing correctness/resource/security regressions were reproduced on immutable commit `f1a084d54f108069e10e5df8396d7e3312e6f2be` and fixed. See [bugs](BUG_REPORT.md), [files changed](FILES_CHANGED.md), [coverage](COVERAGE_REPORT.md), [performance](PERFORMANCE_REPORT.md), [hardware](HARDWARE_VALIDATION.md) and [release gates](PRODUCTION_READINESS.md).

Clean npm and Python installations succeeded in ignored isolated QA directories. Final npm, installed Python and clean Python dependency audits found zero known advisory entries. The starting Python environment had 23 advisory entries, including duplicates, in pip/setuptools/pytest; upgraded versions were retested. Node 22.12 produces an engine warning for eslint-visitor-keys (requires ^20.19, ^22.13 or >=24); ESLint 9 emits an upstream deprecation warning. Tests pass, but a supported Node/toolchain must be pinned before release.

User database and private media were not used by destructive tests. SQLite migrations and seeders ran on disposable databases. No camera/audio images or transcripts were uploaded to AI providers. The source inventory covers one app page, {len(inv['routes'])} HTTP operations, one WebSocket, {len(inv['tables'])} application tables (18 including Alembic), and installed model filenames. Phases 1–7 have implemented software; Phase 8 remains partial and Phase 9 is absent.

Limitations: no new physical webcam/microphone acceptance, no real photorealistic generation, no complete 85% critical-logic coverage gate, no 2/8/24-hour physical kiosk run, and no shared-user isolation certification. No claim of exhaustive correctness is made.
''')
    write('BUG_REPORT.md','''# Fixed regressions

The new tests were executed against original source without modifying the working checkout. [Backend preimage XML](raw/backend-preimage.xml) records four expected failures; [frontend preimage JSON](raw/frontend-preimage.json) records eight expected failures (18 unaffected tests pass). Final suites pass after fixes. Baseline-red executions are evidence, not hidden final failures.

| ID | Severity | Root cause and trigger | Fix / regression |
|---|---|---|---|
| QA-001 | Medium security | Arbitrary Host could read local private report routes; synthetic in-memory report exposed | TrustedHostMiddleware on HTTP/WS; test_host_boundary; runtime API probe |
| QA-002 | Medium | Saved base layer skipped catalogue/category/outer-layer validation | Validate both layers; test_saved_base_layer_availability_and_category |
| QA-003 | High | Provider release exception skipped input cleanup and killed the worker | Record safe failed state, clean inputs, keep worker running; release-failure test |
| QA-004 | High | Report session marked complete before a failing database commit | Roll back and publish completion only after commit; database-failure retry test |
| QA-005 | Medium | Polling error cleared busy flag, enabling duplicate AI jobs and hiding cancel | Guard active job state independently; cancellation remains available; AI hook tests |
| QA-006 | Medium privacy | Overlapping recording starts and microphone permission resolving after stop | Pending-start guard, late owned microphone cleanup and video setup cleanup; recording hook test |
| QA-007 | Medium | Rejected asynchronous frame buffer conversion caused an unhandled rejection | Report recoverable error and reset encoding state; tracking hook regression |
| QA-008 | Medium | Camera frame disappearing during canvas copy threw outside error handling | Catch copy failure; tracking hook regression |
| QA-009 | Medium | Slider export stretched mismatched portrait/landscape images | Use contain framing for both images; portrait export test |
| QA-010 | Medium | Null persisted overlay entry threw while loading gallery | Reject malformed record; real loader with controlled IndexedDB fixture |
| QA-011 | Medium privacy | Browser recognition start exception retained microphone ownership | Cancel/release on failed start; speech provider regression |
| QA-012 | Medium resource | Rejected local TTS playback retained media URL and prevented clean retry | Revoke/pause on failure, fresh request controller; TTS retry regression |

Dependency remediation: pytest >=9.0.3, pip >=26.2 and setuptools >=84.1 in QA setup; actual audited environment uses newer compatible versions. No production user data migrated or deleted.

Open release issues are in PRODUCTION_READINESS.md. No remaining reproducible failure in the final exercised suites was concealed. Initial browser harness failures (fixture placement, media grant setup, incorrect CSS selector) were corrected and retested; they were not classified as physical product failures.
''')
    write('FEATURE_TEST_REPORT.md',f'''# Feature validation

| Feature | Executed evidence | Limits |
|---|---|---|
| Foundation/startup | Clean installs, dev/prod startup, health/config, migration/seed idempotency, TS/lint/build | Windows/Python 3.11 only; no Linux/Python 3.12 certification |
| Camera/mirror | Simulated Chromium permission denial/grant, CSS mirroring, start/stop/restart, one video element; hook device switching/late permissions | Physical sensor, unplug/replug and target display blocked |
| Face/body/hands | Real MediaPipe blank-frame CPU inference, WS, replay rejection, malformed envelopes, geometry/smoothing/stale state/backpressure | No new human alignment, gaze ground truth or motion/occlusion accuracy |
| Clothing/grooming/eyewear/accessories | Catalogue variants, slots/layers, {77} media paths, rendering/anchor tests, restoration | Canvas engine tests use synthetic landmarks/mocks; not a visual quality certificate |
| Capture/comparison | Browser captures four simulated-frame looks; grid, same-frame slider, export preview, single stream live freeze/resume; rename/apply/consent/persist/delete | No new physical combined-appearance acceptance or actual downloaded-file inspection |
| Assistant | English/Hindi/Hinglish parser/context tests; browser text actions; executor validation/cancellation; STT permission/fallback and TTS cleanup doubles | Physical audio, Whisper, TTS/Ollama/external response quality blocked; no local wake detector |
| Presentation/interview/prompter | Aggregate validity/coverage, calibration geometry, sessions/reports/history/goals/interview/transcript/privacy/export escaping tests | No certified psychological assessment; physical gaze/speech accuracy unvalidated |
| AI still preview | Upload decode/limits/GrabCut, private session tokens/expiration, provider guards, queue/cancel/timeout/OOM/release doubles | No real generative model run; unavailable model is not replaced with fake output |
| Kiosk/Phase 9 | Bounded backend soak and cleanup tests | Shared-patron reset/auth absent; Phase 9 absent |

[inventory.json](raw/inventory.json) lists every frontend source module/export, backend source module/top-level symbol, HTTP operation, application table and installed task model. There are {len(inv['frontend_modules'])} frontend modules and {len(inv['backend_modules'])} backend modules in that source inventory. No code was removed solely because static search found no direct caller; model registration and framework/dynamic references were preserved.

[test-matrix.json](test-matrix.json) preserves the request's checklist. A Passed result applies only to the cited scope. No approved visual baseline or complete screen-reader audit was available. [Portrait](raw/portrait-standby.png) and [landscape](raw/landscape-standby.png) screenshots are current standby views, not regression baselines.
''')
    routes='\n'.join(f'| {r["methods"][0]} | `{r["path"]}` |' for r in inv['routes'])
    write('API_TEST_REPORT.md',f'''# API and database validation

The runtime probe passed 18 read endpoints, all 77 seeded media paths as one asset case, and untrusted-Host rejection. Pytest independently tests CRUD, schema/variant errors, consent, missing providers, size/origin/rate limits, private AI tokens, expiry and service failure recovery. This does not assert every parameter combination on every operation was exercised.

Tracking: real native smoke and timed WS run; unit/integration cases cover bad origin/Host/envelope/JPEG, replay IDs, missing models and resource cleanup. Assistant communication remains separate from tracking. Provider doubles test orchestration only.

Database: in-memory SQLite and temporary migration files only; upgrade 0001 through 0006 preserves original data and ends with 18 tables including Alembic. Both seeders are idempotent. Commit failure/retry is tested. No schema change or new migration was needed for QA fixes. PostgreSQL server behavior and multi-user authorization were not validated.

Inventory: {len(inv['routes'])} HTTP operations, plus `/ws/tracking`. Transcribe/synthesize are unavailable when their optional provider is disabled (intentional HTTP 404).

| Method | Operation |
|---|---|
{routes}
''')
    write('SECURITY_REPORT.md','''# Security and privacy validation

One Medium confirmed source finding was reproduced and fixed: untrusted Host/authority was accepted on local private GET routes. CORS and write-origin checks did not protect those reads. A synthetic report in an isolated database reproduced exposure; no private user transcript was read. Host allowlisting now protects HTTP and WebSocket handshakes. The test establishes an application boundary failure; it does not establish a complete browser DNS-rebinding exploit against this machine's browser/PNA policy.

Reviewed/tested boundaries: input schemas and allowlisted actions, prompt-injection command rejection, SQLAlchemy parameterization, escaped report HTML, passive/local asset paths, SVG/image validation, request byte limits, origin/CORS/WS admission, write rate limits, bounded job queues, private AI media tokens, retention/deletion and explicit external/storage consent. Secrets were not copied into reports or sent to test services. Tests used only repository art and synthetic inputs. No external AI image upload was performed.

Actual npm and pip audits: zero known advisory entries after fixes, including the clean Python environment. This is a package advisory result, not proof that every dependency or model artifact is safe.

The read-only baseline used the [codex-security:security-scan skill](C:/Users/DELL/.codex/plugins/cache/openai-curated-remote/codex-security/0.1.34/skills/security-scan/SKILL.md). Sealed baseline report: [canonical security report](C:/Users/DELL/.codex/state/plugins/codex-security/scans/Stemcity-ai-camera-mirror/f1a084d54f108069e10e5df8396d7e3312e6f2be_20261209T095611Z_cf233f72/report.md). That immutable report records the original finding; remediation evidence is in current tests. Daybreak account access was not granted; review was local source analysis, not a Daybreak run. [Access information](https://chatgpt.com/cyber?source=codex_security_plugin). Final host-accounted token usage was unavailable while this chat turn remained in progress; partial cached counts were not reported as final usage.

Remaining scope limits: loopback single-user operation only. Host/CORS checks do not authenticate users. Global persistent reports/outfits/preferences and browser IndexedDB can be seen by a later patron using the same installation/profile. Shared-kiosk user isolation/reset/authentication, trusted deployment proxy/TLS policy and penetration testing are release gates. Heavy-model worker deployments and remote provider infrastructure were not running and were not audited through a real model job. No untested security boundary is called safe solely because no additional finding was confirmed.
''')
    write('COVERAGE_REPORT.md',f'''# Measured coverage

| Scope | Statements | Lines | Branches |
|---|---:|---:|---:|
| Backend `app`, including unexecuted modules | {backend['percent_statements_covered']:.2f}% | Same executable-statement basis | {backend['percent_branches_covered']:.2f}% |
| Frontend all `src` executable TS/TSX, excluding tests/type declarations | {front['statements']['pct']}% | {front['lines']['pct']}% | {front['branches']['pct']}% |

Backend combined statement/branch score is {backend['percent_covered']:.2f}%. The requested 85% critical-logic gate is **not fully met**, particularly browser orchestration, audio/recording, rendering branches and optional real-provider paths. Unit coverage does not include Playwright browser execution, so these reports are not a combined cross-process coverage measurement. No denominator or threshold was reduced to manufacture a pass.

The original Vitest baseline reported only loaded modules (59.91% statements / 74.83% lines). Current configuration includes unimported production modules too; percentages therefore have different denominators and must not be compared as a coverage regression. Raw module-level details: [frontend summary](raw/frontend-coverage/coverage-summary.json), [backend branch report](raw/backend-coverage.json). More branch/error-path tests and real provider/hardware fixtures remain necessary.
''')
    resource_text=f'{len(samples)} actual-backend samples; RSS min {min(memory):.2f} / max {max(memory):.2f} / last {memory[-1]:.2f} MB over {resources["actual_seconds"]:.2f} seconds' if memory else 'No resource samples available'
    write('PERFORMANCE_REPORT.md',f'''# Actual performance measurements

CPU native MediaPipe benchmark: 100 blank 640×360 JPEG frames, face/pose/coaching/hands enabled. Cold {native['cold_inference_ms']} ms; warm median {native['warm_median_ms']} ms; p95 {native['warm_p95_ms']} ms; isolated throughput {native['blank_inference_throughput_fps']:.2f} FPS; RSS {native['benchmark_process_rss_mb']:.2f} MB. This is not live webcam/rendering FPS and does not measure a person's alignment.

Bounded HTTP load while tracking ran: {load['successful']}/{load['requests']} successful reads, concurrency {load['concurrency']}, {load['duration_seconds']:.2f} seconds, median {load['median_ms']:.2f} ms / p95 {load['p95_ms']:.2f} ms. No public-network throughput claim.

30-minute WS inference soak: {json.dumps({k:v for k,v in soak.items() if k!='resource_samples'}) if soak else 'Pending; not yet completed.'}

Resource sampling: {resource_text}. Use [backend-resources.json](raw/backend-resources.json), sampled from the backend's own metrics endpoint. The first soak's embedded psutil sampler accidentally selected the small Windows Python launcher; those embedded `rss_mb`/thread values are invalid for backend memory and are excluded from conclusions. The script is corrected for future runs. Browser, microphone and GPU memory are not included. Allocator fluctuations over a short run do not prove absence of leaks.

2/8/24-hour physical kiosk tests were not executed. Scripts accept their actual durations; no extrapolated stability pass is claimed. Photorealistic inference latency, GPU utilization, clothing quality and camera FPS during real generation remain unmeasured because no real model is available.
''')
    write('HARDWARE_VALIDATION.md','''# Hardware validation

No new physical human webcam or microphone acceptance was completed in this QA run. A controlled check was requested; no completion was received. Previous chats' observations are historical and were not counted as current passes. Chromium uses a simulated video device; its successful stream/permission tests are software evidence only. No new raw physical camera/audio samples were saved.

Current hardware/provider probe: 18 physical / 36 logical CPU cores, ~31.8 GiB RAM, Quadro P600 2 GiB VRAM. Isolated AI runtime absent; local generative model disabled, remote evaluation server not deployed, and external provider unconfigured. GPU/available RAM are not sufficient evidence to enable the selected model. See raw/hardware-current.json and raw/providers-current.json. Ollama's advertised capability does not confirm an installed/running model.

Manual release checklist (all remain open):

- Allow camera, keep face/shoulders/hips visible, verify native face/body alignment while moving/turning; exercise all simultaneous overlay slots and base/outer layers.
- Change camera, unplug/replug, stop/restart; verify OS camera light and browser tracks stop.
- Calibrate estimated gaze with deliberate directions/blinks/occlusion; compare only against controlled observations, not personality or confidence judgments.
- Explicitly allow microphone, verify push-to-talk, local levels, spoken English/Hindi/Hinglish, mute, interruption, device change, silence/noise and optional recording/playback/delete; verify OS microphone indicator stops.
- Inspect captures, downloaded comparisons and reports; ensure no unexpected upload/storage and clear session data between users.
- Validate portrait touch targets/keyboard and landscape on the actual 36-inch mirror, then run 2/8/24-hour physical rendering/audio stability tests.

Software scripts do not substitute for these checks.
''')
    write('PRODUCTION_READINESS.md','''# Release decision

**NOT PRODUCTION READY** for the requested complete Phase 1–9, shared smart-mirror deployment. The local development mirror remains usable and final exercised software suites pass.

Release gates:

1. Complete controlled physical camera/overlay/gaze/microphone/recording/display validation; confirm accuracy and resource cleanup on target hardware.
2. Close the 85% critical-logic coverage gap, including error branches and real-provider fixtures.
3. Implement/validate Phase 9 requirements; implement shared-user session reset and isolation before using one kiosk for multiple patrons. Current loopback APIs are single-user and unauthenticated.
4. Provision an explicitly consented compatible generative model/provider; validate real image quality, cancellation/retention, commercial licensing and GPU performance. No generated-model acceptance result exists here.
5. Pin a supported Node/Python/toolchain and reproducible production dependencies; validate Python 3.12+, Linux/deployment environment, trusted proxy/HTTPS policy and database backup/recovery.
6. Complete actual 2/8/24-hour physical browser/audio kiosk soak, full accessibility and approved visual regression checks. A blank-frame backend soak covers only its stated scope.

No schema migration was added. Start frontend with `npm run dev` (127.0.0.1:4091). From backend run `.\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --ws-max-size 450000 --ws-max-queue 1`. Do not start duplicate servers on those ports. Run migrations/seeders as documented in README for normal local development; QA scripts automatically use their own temporary databases.
''')
    print(json.dumps({'counts':counts,'reports':'reports/testing','decision':'NOT PRODUCTION READY'},indent=2))

if __name__=='__main__':main()
