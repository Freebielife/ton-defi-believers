"""Browser acceptance for mobile, desktop, local-file and offline use."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
import os,json
from datetime import datetime, timezone, timedelta
import copy
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUTPUT=ROOT/'qa-output';OUTPUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'public')))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
results=[]

def overflow(page):
    return page.evaluate('''() => ({page:document.documentElement.scrollWidth>innerWidth+1, elements:[...document.querySelectorAll('main *,header *,footer *')].filter(x=>x.getBoundingClientRect().width>0&&getComputedStyle(x).position!=='absolute'&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.id||x.className).slice(0,15)})''')

try:
 with sync_playwright() as p:
    options={'headless':True,'args':['--no-sandbox']}
    if os.getenv('CHROMIUM_EXECUTABLE'):options['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=p.chromium.launch(**options)
    for width in [320,390,760,1024,1440]:
        context=browser.new_context(viewport={'width':width,'height':900},timezone_id='Europe/Chisinau')
        page=context.new_page();errors=[];external=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def network(route):
            if not route.request.url.startswith(base):external.append(route.request.url);route.abort()
            else:route.continue_()
        page.route('**/*',network)
        page.goto(base,wait_until='networkidle')
        assert page.locator('.market-row').count()==20
        assert not overflow(page)['page'],(width,overflow(page))
        assert page.locator('img').evaluate_all('(images)=>images.filter(i=>i.getBoundingClientRect().width>0&&i.getBoundingClientRect().top<innerHeight&&i.getBoundingClientRect().bottom>0&&i.complete&&i.naturalWidth===0).map(i=>i.src)')==[]
        first=page.locator('.market-row').first
        first.locator('[data-favorite]').click()
        assert page.locator('#favoriteCount').inner_text()=='1'
        page.locator('#favoritesButton').click()
        assert page.locator('.market-row').count()==1
        page.reload(wait_until='networkidle')
        assert page.locator('#favoriteCount').inner_text()=='1'
        page.locator('#favoritesButton').click()
        assert page.locator('.market-row').count()==1
        page.locator('.details-button').first.click()
        assert page.locator('dialog').evaluate('(d)=>d.open')
        assert page.locator('.detail-section svg').count()==1
        assert not page.locator('dialog').evaluate('(d)=>d.scrollWidth>d.clientWidth+1')
        page.screenshot(path=str(OUTPUT/f'details-{width}.png')) if width in [320,390,1440] else None
        page.locator('#closeDialog').click()
        page.locator('#favoritesButton').click()
        for strategy in ['lending','liquidity-pool','vault','staking','liquid-staking','all']:
            page.locator(f'[data-strategy="{strategy}"]').click()
            assert page.locator(f'[data-strategy="{strategy}"]').get_attribute('aria-pressed')=='true'
            assert not overflow(page)['page'],(width,strategy,overflow(page))
        page.locator('[data-asset="stable"]').click()
        assert page.locator('.market-row').count()>0
        page.locator('[data-asset="all"]').click()
        page.locator('#searchInput').fill('GiftCredit')
        assert page.locator('.market-row').count()==2
        page.locator('.details-button').first.click()
        assert 'GiftCredit' in page.locator('#dialogTitle').inner_text()
        page.keyboard.press('Escape')
        assert not page.locator('dialog').evaluate('(d)=>d.open')
        page.locator('#searchInput').fill('no-matching-product-123456789')
        assert page.locator('#emptyState').is_visible()
        page.locator('#resetButton').click()
        page.locator('#moreButton').click()
        assert page.locator('.market-row').count()==40
        page.locator('#sortSelect').select_option('yield')
        page.locator('#languageButton').click()
        assert page.locator('html').get_attribute('lang')=='en'
        assert not overflow(page)['page'],(width,'en',overflow(page))
        page.locator('#methodButton').click()
        assert 'Methodology' in page.locator('#dialogTitle').inner_text()
        page.locator('#closeDialog').click()
        # A failed local refresh must retain the loaded catalog.
        context.set_offline(True)
        before=page.locator('.market-row').count()
        page.locator('#refreshButton').click()
        page.wait_for_function("!document.getElementById('refreshButton').disabled")
        assert page.locator('.market-row').count()==before
        assert 'retained' in page.locator('#dataStatus').inner_text()
        context.set_offline(False)
        page.locator('#languageButton').click()
        page.reload(wait_until='networkidle')
        page.screenshot(path=str(OUTPUT/f'home-{width}.png'),full_page=True) if width in [320,390,1440] else None
        assert not errors,(width,errors)
        assert not external,(width,external)
        results.append({'width':width,'overflow':False,'javascriptErrors':errors,'externalRequests':external,'flows':'filters/search/sort/favorites/persistence/dialog/history/escape/RU-EN/offline-refresh'})
        context.close()
    # Open a plain file and prohibit HTTP: the bundled snapshot must render.
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    page=context.new_page();errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('http**://**/*',lambda route:route.abort())
    page.goto((ROOT/'public/index.html').as_uri(),wait_until='load')
    assert page.locator('.market-row').count()==20
    assert page.locator('.animated-flag').count()==0
    assert not overflow(page)['page']
    assert not errors,errors
    results.append({'mode':'file://, reduced-motion, no HTTP','rendered':20,'javascriptErrors':errors})
    single=context.new_page();single_errors=[]
    single.on('pageerror',lambda e:single_errors.append(str(e)))
    single.goto((ROOT/'RESISTANCE_UPLOAD/index.html').as_uri(),wait_until='load')
    assert single.locator('.market-row').count()==20
    assert not overflow(single)['page']
    assert not single_errors,single_errors
    assert single.locator('img').evaluate_all('(images)=>images.every(i=>i.src.startsWith("data:"))')
    results.append({'mode':'single HTML, file://, reduced-motion','rendered':20,'javascriptErrors':single_errors})
    # The TON bundle refreshes a stale local snapshot from the public feed.
    live_context=browser.new_context(viewport={'width':390,'height':844})
    live=live_context.new_page();live_errors=[];requests=[]
    live.on('pageerror',lambda e:live_errors.append(str(e)))
    instant=datetime.now(timezone.utc)
    live.clock.install(time=instant)
    fixture=json.loads((ROOT/'public/data/market-catalog.json').read_text())
    phase=[1]
    def live_feed(route):
        requests.append(route.request.url)
        if phase[0]==4:
            route.abort();return
        data=copy.deepcopy(fixture)
        minutes=0 if phase[0]==1 else 10 if phase[0]==2 else 120
        timestamp=(instant+timedelta(minutes=minutes)).isoformat()
        data['generatedAt']=timestamp
        data['opportunities'][0]['yield']['value']=17.77 if phase[0]==1 else 18.88
        data['opportunities'][0]['source']['observedAt']=timestamp
        route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(data))
    live.route('https://freebielife.github.io/ton-defi-believers/data/market-catalog.json*',live_feed)
    live.route('https://raw.githubusercontent.com/Freebielife/ton-defi-believers/main/public/data/market-catalog.json*',live_feed)
    live.route(base+'/ton-site.html',lambda r:r.fulfill(status=200,content_type='text/html',body=(ROOT/'RESISTANCE_UPLOAD/index.html').read_text()))
    live.goto(base+'/ton-site.html',wait_until='networkidle')
    live.wait_for_function("document.querySelector('.yield-number').textContent.includes('17,77')")
    assert len(requests)==2
    phase[0]=2
    live.clock.fast_forward(600000)
    live.wait_for_function("document.querySelector('.yield-number').textContent.includes('18,88')")
    assert len(requests)==4
    phase[0]=3
    live.locator('#refreshButton').click()
    live.wait_for_function("!document.getElementById('refreshButton').disabled")
    assert '18,88' in live.locator('.yield-number').first.inner_text()
    assert 'сохран' in live.locator('#dataStatus').inner_text().lower()
    phase[0]=4;live_context.set_offline(True)
    live.locator('#refreshButton').click()
    live.wait_for_function("!document.getElementById('refreshButton').disabled")
    assert '18,88' in live.locator('.yield-number').first.inner_text()
    assert not overflow(live)['page']
    assert not live_errors,live_errors
    assert live.locator('a[href]').evaluate_all("links=>links.every(a=>a.getAttribute('href').startsWith('#')||a.href.startsWith('https://')||new URL(a.href).origin===location.origin)")
    results.append({'mode':'TON bundle live-feed mock','initialRefresh':True,'automatic10min':True,'futureAndOlderRejected':True,'offlineRetained':True,'overflow':False,'javascriptErrors':live_errors})
    live_context.close()
    # Untrusted provider strings must remain inert text.
    page.evaluate('''() => {const item=window.__YIELD_SNAPSHOT__.opportunities[0];item.product='<img src=x onerror="window.__injected=1">';}''')
    page.locator('#searchInput').fill('GRAM')
    assert page.locator('img[src=x]').count()==0
    assert not page.evaluate('() => Boolean(window.__injected)')
    context.close();browser.close()
    (OUTPUT/'ui-report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(results,ensure_ascii=False,indent=2))
finally:server.shutdown()
