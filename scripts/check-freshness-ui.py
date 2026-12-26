"""Offline browser contracts for refresh outcomes and observation expiration."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from datetime import datetime, timezone, timedelta
import copy, json, os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'qa-output'
OUTPUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT / 'public')))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
instant = datetime.now(timezone.utc)
def stamp(minutes): return (instant + timedelta(minutes=minutes)).isoformat()
fixture = json.loads((ROOT / 'data/market-catalog.json').read_text())
fixture['opportunities'] = fixture['opportunities'][:2]
fixture['generatedAt'] = stamp(-20)
for row in fixture['opportunities']:
    row['source']['observedAt'] = stamp(-30)
    row['source']['fetchedAt'] = stamp(-30)
    row['sourceError'] = False
    row['tvlUsd'] = 20000
fixture['settings']['staleAfterHours'] = 2

def catalog(build=-20, observations=(-30, -30), failed=False):
    data = copy.deepcopy(fixture)
    data['generatedAt'] = stamp(build)
    for row, age in zip(data['opportunities'], observations):
        row['source']['observedAt'] = stamp(age)
        row['sourceError'] = failed
    return data

def overflow(page):
    return page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')

checks = []
try:
 with sync_playwright() as p:
    options = {'headless': True, 'args': ['--no-sandbox']}
    if os.getenv('CHROMIUM_EXECUTABLE'): options['executable_path'] = os.environ['CHROMIUM_EXECUTABLE']
    browser = p.chromium.launch(**options)
    for width in [320, 390, 1440]:
        context = browser.new_context(viewport={'width': width, 'height': 900}, timezone_id='Europe/Chisinau')
        page = context.new_page()
        page.clock.install(time=instant)
        errors, external = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        response = [catalog()]
        def route_request(route):
            url = route.request.url
            if not url.startswith(base):
                external.append(url); route.abort(); return
            if '/data/snapshot.js' in url:
                route.fulfill(content_type='application/javascript', body='window.__YIELD_SNAPSHOT__=' + json.dumps(fixture) + ';')
            elif '/data/market-catalog.json' in url:
                if response[0] is None: route.abort()
                else: route.fulfill(content_type='application/json', body=json.dumps(response[0]))
            else: route.continue_()
        page.route('**/*', route_request)
        page.goto(base, wait_until='networkidle')
        status = page.locator('#dataStatus')
        notice = page.locator('#freshnessNotice')
        def refresh(payload):
            response[0] = payload
            page.locator('#refreshButton').click()
            page.wait_for_function("!document.getElementById('refreshButton').disabled")
        assert status.inner_text() == 'Новых данных нет'
        assert status.get_attribute('data-freshness') == 'fresh'
        assert not notice.is_visible()
        original = page.locator('.yield-number').first.inner_text()
        # Same timestamp with changed values must be a no-op.
        same = catalog(); same['opportunities'][0]['yield']['value'] = 99.99
        refresh(same)
        assert status.inner_text() == 'Новых данных нет'
        assert page.locator('.yield-number').first.inner_text() == original
        # New dated observations update the page.
        fresh = catalog(-1, (-1, -1)); fresh['opportunities'][0]['yield']['value'] = 17.77
        refresh(fresh)
        assert status.inner_text() == 'Получен новый снимок'
        assert '17,77' in page.locator('.yield-number').first.inner_text()
        # Older, future, invalid, and unreachable responses retain that snapshot.
        refresh(catalog(-10))
        assert 'старее' in status.inner_text()
        for invalid in [catalog(120, (120, 120)), {'schemaVersion': 'bad'}, None]:
            refresh(invalid)
            assert 'Сохранён последний загруженный снимок' in status.inner_text()
            assert '17,77' in page.locator('.yield-number').first.inner_text()
        # A new build timestamp does not renew old observations.
        refresh(catalog(0, (-180, -180)))
        assert status.inner_text() == 'Источник вернул устаревший снимок'
        assert status.get_attribute('data-freshness') == 'stale'
        assert '0/2' in notice.inner_text()
        page.locator('#languageButton').click()
        assert status.inner_text() == 'The source returned a stale snapshot'
        assert '0/2' in notice.inner_text()
        assert not overflow(page)
        page.screenshot(path=str(OUTPUT / f'freshness-stale-{width}.png'), full_page=True)
        page.locator('#languageButton').click()
        # Mixed fresh/stale observations are visible independently of source coverage=ok.
        page.clock.fast_forward(60000)
        mixed = catalog(1, (0, -180))
        refresh(mixed)
        assert status.get_attribute('data-freshness') == 'partial'
        assert '1/2' in notice.inner_text()
        # Explicit source errors are not fresh, even with recent timestamps.
        page.clock.fast_forward(60000)
        refresh(catalog(2, (0, 0), failed=True))
        assert status.get_attribute('data-freshness') == 'stale'
        # Boundary expiration updates an open dialog and cards without any HTTP.
        page.clock.fast_forward(60000)
        refresh(catalog(3, (0, 0)))
        page.locator('.details-button').first.click()
        context.set_offline(True)
        page.clock.fast_forward(116 * 60000)
        assert status.get_attribute('data-freshness') == 'fresh'
        page.clock.fast_forward(2 * 60000)
        assert status.get_attribute('data-freshness') == 'stale'
        assert '0/2' in notice.inner_text()
        assert 'Данные устарели' in page.locator('#dialogContent').inner_text()
        page.locator('#closeDialog').click()
        assert not overflow(page)
        assert not errors, errors
        assert not external, external
        checks.append({'width': width, 'sameTimestampNoOp': True, 'newSnapshot': True,
                       'olderFutureInvalidOfflineRetained': True, 'newBuildOldObservations': True,
                       'partialAndSourceError': True, 'clockExpirationAndDialog': True,
                       'RU_EN': True, 'overflow': False, 'javascriptErrors': errors, 'externalRequests': external})
        context.close()
    # file:// expiration works without any network activity.
    context = browser.new_context(viewport={'width': 390, 'height': 844})
    page = context.new_page(); page.clock.install(time=instant)
    requests = []
    page.route('http**://**/*', lambda r: (requests.append(r.request.url), r.abort()))
    page.goto((ROOT / 'RESISTANCE_UPLOAD/index.html').as_uri())
    page.clock.fast_forward(121 * 60000)
    assert page.locator('#dataStatus').get_attribute('data-freshness') == 'stale'
    assert page.locator('#freshnessNotice').is_visible()
    assert not requests
    checks.append({'fileOfflineExpiration': True, 'externalRequests': requests})
    context.close(); browser.close()
    (OUTPUT / 'freshness-ui-report.json').write_text(json.dumps(checks, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(checks, ensure_ascii=False, indent=2))
finally:
 server.shutdown()
