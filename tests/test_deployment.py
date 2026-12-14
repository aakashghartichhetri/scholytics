"""Serving release acceptance: verify actual evidence-mode API and package contracts."""
import hashlib,json,re
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app import store,research_store
from scripts.build_web import assemble
ROOT=Path(__file__).resolve().parents[1]

@pytest.fixture(scope='module')
def client():
    with TestClient(app) as c:yield c

@pytest.mark.parametrize('path',['/','/explore','/compare','/methodology','/docs','/openapi.json','/robots.txt','/favicon.ico','/apple-touch-icon.png','/theme/scholytics.css','/assets/app.js'])
def test_serving_paths(client,path):
    r=client.get(path);assert r.status_code==200
    assert 'x-content-type-options' in r.headers
    if path not in ['/robots.txt']:assert r.headers['x-robots-tag']=='noindex, nofollow'

@pytest.mark.parametrize('path',['/','/explore','/compare','/methodology'])
def test_approved_navigation(client,path):
    html=client.get(path).text
    nav=re.search(r'<nav aria-label="Main navigation">(.*?)</nav>',html,re.S)[1]
    assert re.findall(r'href="([^\"]+)"',nav)==['#home','#map','#compare','#method']
    assert '/assets/scholytics-brand.webp' in html

@pytest.mark.parametrize('name',['school_evidence.json','validation_report.json','eda_report.json','related_catalog.json','unmapped_catalog.json'])
def test_frozen_serving_receipt(name):
    data=ROOT/'data/analytics-data';receipt=json.loads((data/'release_manifest.json').read_text());assert hashlib.sha256((data/name).read_bytes()).hexdigest()==receipt['files'][name]
    assert receipt['public_rankings_approved'] is False

@pytest.mark.parametrize('name',['borough_outlines.json','school_district_boundaries.geojson','elementary_school_zones_2024_2025.geojson','middle_school_zones_2024_2025.geojson','zip_code_boundaries.geojson','neighborhood_boundaries.geojson','traffic_grid.geojson'])
def test_geographic_assets(client,name):
    assert client.get('/assets/layers/'+name).status_code==200

@pytest.mark.parametrize('path',['/data/row-data/manifest.json','/data/analytics-data/school_evidence.json','/data/analytics-data/validation_report.json','/frontend/bundles.json','/.env','/api/private','/api/research'])
def test_private_paths_not_served(client,path):assert client.get(path).status_code==404

@pytest.mark.parametrize('mode',['research','demo','live','invalid'])
def test_unsupported_mode_fails_closed(monkeypatch,mode):
    monkeypatch.setenv('SCHOLYTICS_MODE',mode)
    with pytest.raises(RuntimeError):store.mode()

@pytest.mark.parametrize('query',['grade=9','minimum=101','radius=1','limit=0','lat=91&lon=0&radius=1','bbox=bad','sort=research','offset=-1'])
def test_bad_filters(client,query):assert client.get('/api/schools?'+query).status_code==422

def test_snapshot_quality_and_privacy(client):
    assert client.get('/api/health').json()=={'status':'ok','mode':'evidence','schools':1394}
    assert client.get('/api/readiness').json()['public_rankings_ready'] is False
    q=client.get('/api/evidence-quality').json();assert (q['mapped'],q['unmapped'],q['complete'],q['source_families'])==(1394,42,1076,16)
    assert q['coverage']=={'child':1394,'incidents':1381,'cafeteria':1165,'traffic':1394,'air':1393,'survey':1214}
    rows,audit,eda=research_store.load();assert len(rows)==1394 and all('research' not in r and r['metrics']==[None]*6 for r in rows)
    assert not any(k in audit for k in ('composite','sensitivity','metrics')) and 'sensitivity' not in eda
    assert not (ROOT/'data/row-data').exists() and not (ROOT/'data/clean-data').exists()
    summary=client.get('/api/research-summary').json();assert summary['audit']['traffic']['crashes']==273484 and summary['audit']['traffic']['pedestrians']==30142
    fallback=json.loads((ROOT/'frontend/js/shared/frozen-aggregates.js').read_text().split('const frozenAggregates = ',1)[1].rstrip().removesuffix(';'))
    assert fallback['quality']=={k:q[k] for k in fallback['quality']}
    assert fallback['traffic']=={k:summary['audit']['traffic'][k] for k in fallback['traffic']}

def test_all_mapped_points_and_filters(client):
    data=client.get('/api/schools?limit=60&map_points=true').json();assert data['total']==1394 and len(data['schools'])==60 and len(data['map_points'])==1394
    assert all('research' not in x and x.get('score') is None for x in data['schools'])
    assert all('research_index' not in x for x in data['map_points'])
    filtered=client.get('/api/schools?borough=Queens&limit=25').json();assert filtered['total']==315 and all(x['borough']=='Queens' for x in filtered['schools'])
    second=client.get('/api/schools?limit=60&offset=60').json();assert not set(x['id'] for x in data['schools']) & set(x['id'] for x in second['schools'])
    search=client.get('/api/schools?q=Rego%20Park&limit=10').json();assert search['total']>0

def test_comparisons_and_school_details(client):
    ids=[r['id'] for r in client.get('/api/schools?limit=5').json()['schools']]
    for count in (2,3,4):
        result=client.get('/api/compare',params={'ids':','.join(ids[:count])});assert result.status_code==200
        assert [r['id'] for r in result.json()['schools']]==ids[:count]
        assert all(r['score'] is None and 'research' not in r for r in result.json()['schools'])
    for bad in (ids[:1],ids,[ids[0],ids[0]]):assert client.get('/api/compare',params={'ids':','.join(bad)}).status_code==422
    assert client.get('/api/schools/'+ids[0]).json()['id']==ids[0]
    assert client.get('/api/schools/not-a-school').status_code==404

def test_sources_and_address_consent(client,monkeypatch):
    source=client.get('/api/sources').json();assert len(source['sources'])==16 and all(s['snapshot_included'] for s in source['sources'])
    assert client.post('/api/geocode',json={'address':'Test address','consent':False}).status_code==422
    assert client.post('/api/geocode',json={'address':'x'*5000,'consent':True}).status_code==413
    monkeypatch.setattr('app.geocode.lookup',lambda address:[{'label':'Fixture address','lat':40.7,'lon':-73.9}])
    assert client.post('/api/geocode',json={'address':'Test address','consent':True}).json()['candidates'][0]['label']=='Fixture address'

def test_bundle_build_and_all_referenced_assets(client):
    for target,content in assemble().items():assert (ROOT/target).read_bytes()==content
    text='\n'.join(p.read_text() for p in [ROOT/'web/index.html',ROOT/'web/api-reference.html',ROOT/'web/assets/app.js',ROOT/'theme/scholytics.css'])
    names=set(re.findall(r'/assets/([A-Za-z0-9_.-]+\.(?:webp|jpg|png|svg|ico))',text));assert len(names)>=12
    for name in names:assert client.get('/assets/'+name).status_code==200,name
