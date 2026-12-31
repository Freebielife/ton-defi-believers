"""Distinguish stale upstream data from failed live feeds with a valid local fallback."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from datetime import datetime, timezone, timedelta
import copy,json,os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa-output';OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'public')))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
now=datetime.now(timezone.utc)
old=(now-timedelta(hours=6)).isoformat()
fixture=json.loads((ROOT/'data/market-catalog.json').read_text())
fixture['opportunities']=fixture['opportunities'][:2]
fixture['generatedAt']=old
for row in fixture['opportunities']:
 row['sourceError']=False;row['archived']=False;row['tvlUsd']=20000
 row['availability']={'status':'unverified','reason':'not-checked'}
 row['source']['fetchedAt']=old;row['source']['observedAt']=old
html=(ROOT/'RESISTANCE_UPLOAD/index.html').read_text()
html=html.replace((ROOT/'public/data/snapshot.js').read_text(),'window.__YIELD_SNAPSHOT__='+json.dumps(fixture)+';')
results=[]
try:
 with sync_playwright() as p:
  options={'headless':True,'args':['--no-sandbox']}
  if os.getenv('CHROMIUM_EXECUTABLE'):options['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
  browser=p.chromium.launch(**options)
  for width in [320,390,1440]:
   context=browser.new_context(viewport={'width':width,'height':900})
   page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   phase=[1]
   def live_feed(route):
    if phase[0] in [2,4]:route.abort();return
    d=copy.deepcopy(fixture)
    if phase[0]==3:
     d['generatedAt']=now.isoformat()
     for row in d['opportunities']:
      row['source']['fetchedAt']=now.isoformat();row['source']['observedAt']=now.isoformat()
     d['opportunities'][0]['yield']['value']=17.77
    route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(d))
   page.route('https://freebielife.github.io/ton-defi-believers/data/market-catalog.json*',live_feed)
   page.route('https://raw.githubusercontent.com/Freebielife/ton-defi-believers/main/public/data/market-catalog.json*',live_feed)
   page.route(base+'/ton.html',lambda r:r.fulfill(content_type='text/html',body=html))
   page.route(base+'/data/market-catalog.json*',lambda r:r.fulfill(content_type='application/json',body=json.dumps(fixture)))
   page.goto(base+'/ton.html',wait_until='networkidle')
   status=page.locator('#dataStatus')
   assert status.inner_text()=='Источник вернул устаревший снимок'
   assert status.get_attribute('data-freshness')=='stale'
   assert '0/2' in page.locator('#freshnessNotice').inner_text()
   original=page.locator('.yield-number').first.inner_text()
   phase[0]=2;page.locator('#refreshButton').click()
   page.wait_for_function("!document.getElementById('refreshButton').disabled")
   assert status.inner_text()=='Сетевое обновление недоступно. Сохранён последний снимок.'
   assert page.locator('.yield-number').first.inner_text()==original
   assert '0/2' in page.locator('#freshnessNotice').inner_text()
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
   page.screenshot(path=str(OUT/f'network-fallback-{width}.png'),full_page=True)
   page.locator('#languageButton').click()
   assert status.inner_text()=='Live updates are unavailable. The last loaded snapshot is retained.'
   phase[0]=3;page.locator('#refreshButton').click()
   page.wait_for_function("!document.getElementById('refreshButton').disabled")
   assert status.inner_text()=='New snapshot received'
   assert status.get_attribute('data-freshness')=='fresh'
   assert not page.locator('#freshnessNotice').is_visible()
   assert '17.77' in page.locator('.yield-number').first.inner_text()
   # Losing live feeds after recovery still retains the freshest loaded values.
   phase[0]=4;page.locator('#refreshButton').click()
   page.wait_for_function("!document.getElementById('refreshButton').disabled")
   assert 'Live updates are unavailable' in status.inner_text()
   assert '17.77' in page.locator('.yield-number').first.inner_text()
   assert status.get_attribute('data-freshness')=='fresh'
   assert not errors,errors
   results.append({'width':width,'staleBackendDistinguished':True,'blockedFeedsWithLocalFallback':True,'originalDatesRetained':True,'networkRecovery':True,'freshValuesRetainedAfterFeedFailure':True,'RU_EN':True,'overflow':False,'javascriptErrors':errors})
   context.close()
  browser.close()
 (OUT/'refresh-diagnostics-report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps(results,ensure_ascii=False,indent=2))
finally:server.shutdown()
