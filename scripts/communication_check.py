"""Exercise communication recovery with local API responses and controlled failures.
No external map tiles or address provider calls are made.
"""
import json, os, re, shutil
from pathlib import Path
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright
from app.main import app

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT/'web/index.html').read_text()
CSS = (ROOT/'theme/scholytics.css').read_text()
JS = (ROOT/'web/assets/app.js').read_text()
HTML = re.sub(r'<link rel="stylesheet" href="/theme/scholytics\.css(?:\?[^" ]*)?">', lambda _: '<style>'+CSS+'</style>', HTML)
HTML = re.sub(r'<script type="module" src="/assets/app\.js(?:\?[^" ]*)?"></script>','',HTML)
HTML = HTML.replace('</head>','<script>window.fetch=async(path,opts)=>{const r=await window.localAPI(opts?.method||"GET",String(path),opts?.body||null);return new Response(r.body,{status:r.status,headers:{"Content-Type":"application/json"}})};</script></head>')

with TestClient(app) as client, sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox'])
    for width,height in [(1440,900),(390,844)]:
        failures={'/api/health':1}; geo_calls=[]; errors=[]; checks=[]
        def proxy(method,path,body):
            if path == '/api/geocode':
                geo_calls.append(json.loads(body))
                return {'status':200,'body':json.dumps({'candidates':[{'label':'Fixture NYC address','lat':40.7,'lon':-73.9}]})}
            for prefix in list(failures):
                if path.startswith(prefix) and failures[prefix]>0:
                    failures[prefix]-=1
                    return {'status':503,'body':'{}'}
            if not path.startswith(('/api/','/assets/layers/','/assets/geometry.json')): return {'status':404,'body':'{}'}
            result=client.request(method,path,content=body,headers={'content-type':'application/json'})
            return {'status':result.status_code,'body':result.text}
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.expose_function('localAPI',proxy)
        page.set_content(HTML,wait_until='domcontentloaded');page.add_script_tag(content=JS,type='module')
        page.locator('#retry-start').wait_for();page.locator('#retry-start').click();page.locator('.cin-hero').wait_for();checks.append('startup recovery')
        failures['/api/schools?']=1
        page.evaluate('location.hash="map"');page.locator('#retry').wait_for();page.locator('#retry').click();page.locator('#results .school').first.wait_for();checks.append('school search recovery')
        failures['/api/schools/']=1
        page.locator('#results .school [data-detail]').first.click();page.locator('#retry-detail').wait_for();page.locator('#retry-detail').click();page.locator('.evidence-compass').wait_for();assert page.locator('#drawer').evaluate('(e)=>e.open');page.locator('#close').click();checks.append('school detail recovery and close')
        page.locator('#filters input[name=q]').fill('Fixture NYC address')
        page.once('dialog',lambda d:d.dismiss());page.locator('[data-near-address]').click();page.wait_for_timeout(200);assert not geo_calls;checks.append('address consent decline: no request')
        page.once('dialog',lambda d:d.accept());page.locator('[data-near-address]').click();page.locator('[data-address-choice]').first.wait_for();assert len(geo_calls)==1 and geo_calls[0]['consent'] is True;page.locator('#close').click();checks.append('address consent accept: simulated result')
        failures['/api/schools?']=1
        page.evaluate('location.hash="compare"');page.locator('#retry-picker').wait_for();page.locator('#retry-picker').click();page.locator('#picker-results .picker-option').first.wait_for();checks.append('comparison search recovery')
        page.locator('#picker-results .picker-option button').nth(0).click();page.wait_for_function("document.querySelector('.picker-count').textContent.includes('1 / 4')")
        failures['/api/compare?']=1
        page.locator('#picker-results .picker-option button').nth(1).click();page.locator('#retry-comparison').wait_for();assert 'Your selected schools have not changed' in page.locator('#comparison').inner_text();page.locator('#retry-comparison').click();page.locator('#comparison table').wait_for();checks.append('comparison failure preserves selection and retries')
        failures['/api/sources']=1
        page.evaluate('location.hash="method/publishers"');page.locator('#sources [data-retry-research]').wait_for();page.locator('#sources [data-retry-research]').click();page.wait_for_function('document.querySelectorAll("#sources .source").length===16');checks.append('publisher list recovery')
        failures['/api/research-summary']=1
        page.evaluate('location.hash="method/audit"');page.locator('#research-summary [data-retry-research]').wait_for();page.locator('#research-summary [data-retry-research]').click();page.locator('.coverage-table').first.wait_for();checks.append('research audit recovery')
        assert not errors,errors
        print(f'PASS {width}: {len(checks)} checks: '+ '; '.join(checks),flush=True)
        page.close()
    browser.close()
print('PASS 18 communication recovery/consent checks',flush=True)
