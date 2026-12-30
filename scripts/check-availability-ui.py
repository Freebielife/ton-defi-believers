"""Read-only fixture UI acceptance for restricted, archived and unverified products."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from datetime import datetime, timezone
import json, copy, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa-output';OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'public')))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
data=json.loads((ROOT/'data/market-catalog.json').read_text())
data['opportunities']=data['opportunities'][:3]
now=datetime.now(timezone.utc).isoformat();data['generatedAt']=now
for i,row in enumerate(data['opportunities']):
 row['id']='fixture-'+str(i);row['tvlUsd']=20000;row['sourceError']=False
 row['source']['observedAt']=now;row['source']['fetchedAt']=now
 row['availability']={'status':'unverified','reason':'not-listed','observedAt':now,'stale':False}
 row['provider']='dedust';row['protocol']='DeDust';row['product']='fixture-'+str(i)
data['opportunities'][0]['availability']['status']='restricted'
data['opportunities'][0]['availability']['reason']='suspended-pool'
data['opportunities'][1]['archived']=True;data['opportunities'][1]['sourceError']=True
results=[]
try:
 with sync_playwright() as p:
  opts={'headless':True,'args':['--no-sandbox']}
  if os.getenv('CHROMIUM_EXECUTABLE'):opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
  browser=p.chromium.launch(**opts)
  for width in [320,390,1440]:
   context=browser.new_context(viewport={'width':width,'height':900})
   page=context.new_page();errors=[];external=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   def route(r):
    u=r.request.url
    if not u.startswith(base):external.append(u);r.abort()
    elif '/data/snapshot.js' in u:r.fulfill(content_type='application/javascript',body='window.__YIELD_SNAPSHOT__='+json.dumps(data)+';')
    elif '/data/market-catalog.json' in u:r.fulfill(content_type='application/json',body=json.dumps(data))
    else:r.continue_()
   page.route('**/*',route);page.goto(base,wait_until='networkidle')
   assert page.locator('.market-row').count()==1
   page.locator('.details-button').click()
   assert 'не подтверждение доступности' in page.locator('#dialogContent').inner_text()
   assert page.locator('.detail-actions a.primary').count()==1
   page.locator('#closeDialog').click()
   page.locator('#unavailableToggle').check()
   assert page.locator('.market-row').count()==3
   for index,word in [(0,'ограничены'),(1,'Архив')]:
    article=page.locator('[data-id="fixture-'+str(index)+'"]')
    assert 'Последний известный APR' in article.inner_text(), (width,index,article.inner_text())
    article.locator('.details-button').click()
    assert word in page.locator('#dialogContent').inner_text()
    assert page.locator('.detail-actions a.primary').count()==0
    page.locator('#closeDialog').click()
   assert 'Последний известный TVL' in page.locator('[data-id="fixture-1"]').inner_text()
   page.locator('#languageButton').click()
   assert 'Last known APR' in page.locator('[data-id="fixture-0"]').inner_text()
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
   page.screenshot(path=str(OUT/f'availability-{width}.png'),full_page=True)
   page.locator('#unavailableToggle').uncheck()
   assert page.locator('.market-row').count()==1
   assert not errors,errors
   assert not external,external
   results.append({'width':width,'restrictedAndArchiveHiddenByDefault':True,'historyAccessible':True,'restrictedAppLinkRemoved':True,'unverifiedNotClaimedAvailable':True,'RU_EN':True,'overflow':False,'javascriptErrors':errors,'externalRequests':external})
   context.close()
  browser.close()
 (OUT/'availability-ui-report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps(results,ensure_ascii=False,indent=2))
finally:server.shutdown()
