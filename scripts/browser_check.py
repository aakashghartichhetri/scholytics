from pathlib import Path
import sys,os,json,re,base64,shutil
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from app.main import app
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright,expect
out=Path(os.environ['SCHOLYTICS_QA_SCREENSHOTS']) if os.environ.get('SCHOLYTICS_QA_SCREENSHOTS') else None
if out:out.mkdir(parents=True,exist_ok=True)
results=[]
def check_typography(page,w,route):
 sizes=page.evaluate("""()=>{let out={}; for(const [tag,size] of Object.entries(innerWidth<=767?{h1:30,h2:24,h3:20,h4:16}:innerWidth<=1023?{h1:40,h2:30,h3:22,h4:16}:{h1:48,h2:35,h3:25,h4:16})){let wrong=[...document.querySelectorAll(tag)].filter(e=>getComputedStyle(e).fontSize!==size+'px'); if(wrong.length)out[tag]=wrong.map(e=>[e.textContent.slice(0,60),getComputedStyle(e).fontSize]);}return out}""")
 assert not sizes,(w,route,sizes)
 small_text=page.evaluate("""()=>[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible' && !e.closest('svg') && [...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim()) && (parseFloat(getComputedStyle(e).fontSize)<(innerWidth<=767?13:14) || parseFloat(getComputedStyle(e).fontSize)>(innerWidth<=767?30:48))).map(e=>[e.tagName,e.className,e.textContent.slice(0,80),getComputedStyle(e).fontSize])""")
 assert not small_text,(w,route,small_text)

with TestClient(app) as c,sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox'])
 def proxy(method,path,body):
  if not path.startswith(('/api/','/assets/layers/','/assets/geometry.json')):return {'status':404,'body':'{}'}
  response=c.request(method,path,content=body,headers={'content-type':'application/json'});return {'status':response.status_code,'body':response.text}
 html=(root/'web/index.html').read_text();css=(root/'theme/scholytics.css').read_text();js=(root/'web/assets/app.js').read_text()
 def uri(path):
  mime={'.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.ico':'image/x-icon'}[path.suffix];return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
 for asset in (root/'web/assets').iterdir():
  if asset.is_file() and asset.suffix in ('.webp','.svg','.jpg','.png','.ico'):
   html=html.replace('/assets/'+asset.name,uri(asset));js=js.replace('/assets/'+asset.name,uri(asset))
 html=re.sub(r'<link rel="stylesheet" href="/theme/scholytics\.css(?:\?[^" ]*)?">',lambda _: '<style>'+css+'</style>',html)
 html=re.sub(r'<script type="module" src="/assets/app\.js(?:\?[^" ]*)?"></script>','',html)
 html=html.replace('</head>','<script>window.fetch=async (path,opts)=>{const r=await window.localAPI(opts?.method||"GET",String(path),opts?.body||null);return new Response(r.body,{status:r.status,headers:{"Content-Type":"application/json"}})};</script></head>')
 for w,h in [(1920,1080),(1440,900),(1280,800),(1024,768),(901,768),(768,1024),(767,900),(600,800),(430,932),(390,844),(375,667),(320,700)]:
  if os.environ.get('SCHOLYTICS_QA_WIDTHS') and str(w) not in os.environ['SCHOLYTICS_QA_WIDTHS'].split(','):continue
  page=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('localAPI',proxy)
  page.set_content(html,wait_until='domcontentloaded');page.add_script_tag(content=js,type='module');page.locator('.cin-hero').wait_for(timeout=12000)
  for route,ready in [('home','.quality-stats'),('map','#results .school'),('compare','#picker-results .picker-option'),('method','.research-weights')]:
   page.evaluate('(r)=>location.hash=r',route);page.locator(ready).first.wait_for();page.wait_for_timeout(200)
   d=page.evaluate('''()=>{let h=document.querySelector('.landing-hero'),c=h.querySelector('.landing-copy'),r=h.getBoundingClientRect();return {scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,heroWidth:r.width,heroHeight:r.height,ratio:c.getBoundingClientRect().width/h.clientWidth,heroOverflow:h.scrollHeight-h.clientHeight,sidePanels:document.querySelectorAll('.landing-summary').length,headerHeight:document.querySelector('header').offsetHeight,logo:document.querySelector('header img').naturalWidth>0,photo:getComputedStyle(h,'::before').backgroundImage.includes('data:image/webp'),photoInset:getComputedStyle(h,'::before').inset,heroTarget:parseFloat(getComputedStyle(h).minHeight),heroTop:r.top+scrollY,heroBottom:r.bottom+scrollY,dockTop:document.querySelector('.mobile-dock').getClientRects().length?document.querySelector('.mobile-dock').getBoundingClientRect().top:innerHeight}}''')
   if d['scrollWidth']>w+1:
    overflow=page.evaluate('''()=>[...document.querySelectorAll('body *')].map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,className:typeof e.className==='string'?e.className:'',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}}).filter(e=>e.right>innerWidth+1||e.left< -1).slice(0,30)''')
    raise AssertionError((w,route,d,overflow))
   assert d['scrollWidth']<=w+1,(w,route,d);assert (.99<=d['ratio']<=1.01 if w<=767 else .779<=d['ratio']<=.781),(w,route,d);assert d['sidePanels']==0,(w,route,d);assert d['heroOverflow']<=2,(w,route,d);assert d['logo'] and d['photo'],d
   assert d['photoInset']=='0px',(w,route,d)
   assert d['heroHeight']>=d['heroTarget']-2,(w,route,d)
   full_screen_required = w >= 768
   if full_screen_required: assert abs(d['heroHeight']-d['heroTarget'])<=1,(w,route,d)
   for previous in results:
    if previous['width']==w and previous['height']==h:
     keys=('heroTop','heroBottom','heroHeight','heroWidth') if full_screen_required else ('heroTop','heroWidth')
     assert all(abs(d[k]-previous[k])<=1 for k in keys),(w,route,d,previous)
   assert abs(d['heroTop']-d['headerHeight'])<=18,(w,route,d)
   assert d['dockTop']-d['heroBottom']<=35,(w,route,d)
   if full_screen_required: assert d['dockTop']-d['heroBottom']>=0,(w,route,d)
   assert page.locator('.reading-section:visible').count()>= (2 if route=='compare' else 3)
   assert page.locator('.home-evidence-band,.evidence-story,.final-action,.scene-facts,.evidence-guide-panel,#compare-overview,.compare-resources').count()==0
   assert page.locator('.landing-hero.reading-section').count()==0
   assert page.locator('.landing-copy > h1:visible').count()==1
   assert page.locator('.landing-copy > h1').inner_text()=={'home':'Make informed school choices','map':'Find schools for your child','compare':'Compare your school options','method':'See how research works'}[route]
   assert page.locator('.landing-copy > h2.landing-headline:visible').count()==1
   assert page.locator('.landing-highlights h3:visible').count()==3
   assert page.locator('.landing-copy > p:visible').count()==2
   assert page.locator('.landing-copy > .landing-lead + :is(.action-row,.map-landing-actions,.research-banner-actions):visible').count()==1
   assert page.locator('.landing-context h3:visible').count()==3
   assert page.locator('.landing-context p:visible').count()==3
   assert len(page.locator('.landing-copy').inner_text().split())<=180
   bad = page.evaluate("""()=>{const hero=document.querySelector('.landing-hero').getBoundingClientRect();return [...document.querySelectorAll('.landing-copy h1,.landing-copy h2,.landing-copy h3,.landing-copy p,.landing-copy .button,.landing-copy button')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return !(r.top>=hero.top-1&&r.bottom<=hero.bottom+1&&r.left>=hero.left-1&&r.right<=hero.right+1&&(getComputedStyle(e).display==='inline'||e.scrollWidth<=e.clientWidth+2))}).map(e=>({text:e.textContent,rect:e.getBoundingClientRect().toJSON(),sw:e.scrollWidth,cw:e.clientWidth,display:getComputedStyle(e).display}))}""")
   assert not bad,(w,route,bad)
   assert page.locator('.footer-section a').count()==4
   assert page.locator('.footer-section').count()==1
   assert page.evaluate("getComputedStyle(document.querySelector('.footer')).backgroundColor") == "rgb(5, 7, 9)"
   expected_cols = 2 if w<=620 else 4
   assert page.evaluate("getComputedStyle(document.querySelector('.footer-row')).flexDirection") == ('column' if w<=1050 else 'row')
   assert page.evaluate("getComputedStyle(document.querySelector('.footer-section')).display") == ('grid' if w<=620 else 'flex')
   check_typography(page,w,route)
   colors=page.evaluate("""()=>['h1','.landing-headline','.landing-context h3','.landing-context p','.landing-note'].map(s=>getComputedStyle(document.querySelector('.landing-copy '+s)).color)""")
   assert len(set(colors))>=4,(w,route,colors)
   for previous in results:
    if previous['width']==w:assert colors==previous['textColors'],(w,route,colors)
   d['textColors']=colors
   edges=page.evaluate("""()=>{let c=document.querySelector('.landing-copy'),h=document.querySelector('.landing-hero').getBoundingClientRect(); return {top:c.querySelector('h1').getBoundingClientRect().top-h.top,bottom:h.bottom-c.querySelector('.landing-note').getBoundingClientRect().bottom}}""")
   assert 0<=edges['top']<=44 and 0<=edges['bottom']<=44,(w,route,edges)
   d.update(contentEdges=edges)
   if w<=767:
    assert page.evaluate('''()=>[...document.querySelectorAll('.footer-section a')].every(a=>a.getBoundingClientRect().height>=44)''')
    page.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
    assert page.evaluate('''()=>document.querySelector('.footer-bottom').getBoundingClientRect().bottom<=document.querySelector('.mobile-dock').getBoundingClientRect().top''')
    if out and w==390 and route=='home':page.screenshot(path=str(out/'390-footer.png'))
    page.evaluate('window.scrollTo(0,0)')
   d["footerColumns"]=expected_cols
   d.update(width=w,height=h,route=route,screenfuls=round(d['scrollHeight']/h,3));results.append(d);print(w,h,route,'hero:',d['heroHeight'],'top:',d['heroTop'],'bottom:',d['heroBottom'],flush=True)
   if out and w==1440 and route=='home':
    page.locator('.footer').screenshot(path=str(out/'1440-footer.png'))
    page.evaluate('window.scrollTo(0,0)')
   if out and w in (1440,390,320):
    if route=='home':
     for image in page.locator('.theme-card img').all():
      image.scroll_into_view_if_needed();page.wait_for_function('(e)=>e.complete && e.naturalWidth>0',arg=image.element_handle())
     page.evaluate('window.scrollTo(0,0)')
    page.screenshot(path=str(out/f'{w}-{route}.png'),full_page=True)
    page.screenshot(path=str(out/f'{w}-{route}-opening.png'))
  for chapter in ['framework','measures','audit','publishers','release','full-document']:
   page.locator(f'.editorial-reading-nav a[href="#method/{chapter}"]').click()
   page.wait_for_function('(r)=>document.querySelector("main").dataset.methodView===r && document.querySelector("main").hasAttribute("data-chapter-page")',arg=chapter)
   assert page.locator('.landing-hero:visible').count()==0,(w,chapter)
   assert page.locator('#chapter-title:visible').count()==1
   assert page.locator('[data-reading-chapter]:visible').count()>0
   assert page.evaluate('scrollY<20'),(w,chapter)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,chapter)
   check_typography(page,w,chapter)
   if chapter!='full-document':assert page.locator(f'[data-reading-chapter]:visible:not([data-reading-chapter="{chapter}"])').count()==0
   if out and w in (1440,390):page.screenshot(path=str(out/f'{w}-chapter-{chapter}.png'))
  page.locator('.research-back').click();page.locator('.landing-hero:visible').wait_for()
  print('PASS dedicated chapter links',w,flush=True)
  if w==1440:
   # Exercise the existing landing buttons as well as the downstream tools.
   page.evaluate('location.hash="home"');page.locator('.landing-hero a[href="#map"]').click();page.locator('#filters').wait_for()
   page.locator('.landing-hero [data-scroll="filters"]').click();assert page.evaluate('scrollY>200')
   page.locator('.landing-hero a[href="#compare"]').click();page.locator('#picker-form').wait_for()
   page.locator('.landing-hero [data-scroll="picker-form"]').click();assert page.evaluate('scrollY>200')
   page.evaluate('location.hash="method"');page.locator('.landing-hero a[href="#method/calculator-section"]').click();page.locator('#calculator').wait_for()
   page.wait_for_function('document.querySelector("main").dataset.methodView==="framework" && document.querySelector("main").hasAttribute("data-chapter-page")')
   assert page.locator('.landing-hero:visible').count()==0
   for chapter in ['framework','measures','audit','publishers','release','full-document']:
    page.evaluate('(r)=>location.hash="method/"+r',chapter);page.wait_for_function('(r)=>document.querySelector("main").dataset.methodView===r',arg=chapter);page.wait_for_timeout(150)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert page.locator('.landing-hero:visible').count()==0;assert page.locator('#chapter-title:visible').count()==1;assert page.evaluate('scrollY<20');assert page.locator('[data-reading-chapter]:visible').count()>0;print('chapter',chapter,flush=True)
   page.evaluate('location.hash="method/publishers"');page.wait_for_function('document.querySelectorAll("#sources .source").length===16');page.locator('#source-query').fill('traffic');page.wait_for_timeout(200);assert 0<page.locator('#sources .source:visible').count()<16
   page.evaluate('location.hash="method"');page.locator('#calculator input[type=range]').first.wait_for();page.locator('#calculator input[type=range]').first.evaluate("e=>{e.value=100;e.dispatchEvent(new Event('input',{bubbles:true}))}");assert '85.0' in page.locator('#calculator').inner_text()
   page.evaluate('location.hash="compare"');page.locator('#picker-results .picker-option button').first.wait_for();page.locator('#picker-results .picker-option button').nth(0).click();page.wait_for_function("document.querySelector('.picker-count').textContent.includes('1 / 4')");page.locator('#picker-results .picker-option button').nth(1).click();page.locator('#comparison table').wait_for();print('PASS browser interactions',flush=True)
  if w in (1440,390):
   # Practical journeys: use real schools, not illustrative placeholders.
   for key in ['child','incidents','traffic','survey','cafeteria','air']:
    page.evaluate('location.hash="home"');page.locator(f'.theme-card[href="#map/measure/{key}"]').wait_for();page.locator(f'.theme-card[href="#map/measure/{key}"]').click()
    page.locator('#results .school').first.wait_for();assert page.locator('#measure-select').input_value()==key,(w,key)
    assert page.evaluate('scrollY>200');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   page.evaluate('location.hash="map"');page.locator('#filters input[name=q]').fill('zzzz-no-school-446');page.locator('#filters button',has_text='Apply filters').click();page.locator('[data-reset-map]').wait_for();page.locator('[data-reset-map]').click();page.locator('#results .school').first.wait_for();assert page.locator('#filters input[name=q]').input_value()==''
   page.evaluate('location.hash="compare"');page.locator('#picker-form input').fill('zzzz-no-school-446');page.locator('#picker-form button').click();page.locator('[data-clear-picker]').wait_for();page.locator('[data-clear-picker]').click();page.locator('#picker-results .picker-option').first.wait_for();assert page.locator('#picker-form input').input_value()==''
   if w==390:
    page.locator('#picker-results .picker-option button').nth(0).click();page.wait_for_function("document.querySelector('.picker-count').textContent.includes('1 / 4')");page.locator('#picker-results .picker-option button').nth(1).click();page.locator('#comparison table').wait_for()
   page.locator('#comparison table').wait_for();assert page.locator('#comparison table thead [data-detail]').count()==2
   page.locator('#comparison table thead [data-detail]').first.click();page.locator('.evidence-compass').wait_for();check_typography(page,w,'school record');page.locator('#close').click()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   page.evaluate('location.hash="method/publishers"');page.wait_for_function('document.querySelectorAll("#sources .source").length===16');page.locator('#source-query').fill('zzzz-no-source-446');assert page.locator('#sources .source:visible').count()==0;page.locator('[data-clear-sources]').click();assert page.locator('#sources .source:visible').count()==16
   print('PASS practical journeys',w,flush=True)
  assert not errors,errors;page.close()
 b.close()
print('PASS',len(results),'routes')
if out:(out/'browser-checks.json').write_text(json.dumps(results,indent=2)+'\n')
