"""Smoke-test the real local HTTP origin with production response headers.

External map tiles and fonts are intentionally blocked for reproducibility.
This checks local serving, navigation, text sizes and browser CSP errors,
not Vercel infrastructure or external service availability.
"""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    origin = f'http://127.0.0.1:{port}'
    server = subprocess.Popen([sys.executable, '-m', 'uvicorn', 'app.main:app',
                               '--host', '127.0.0.1', '--port', str(port)],
                              cwd=ROOT, stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                with urlopen(origin + '/api/health', timeout=1) as response:
                    assert response.status == 200
                break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError('Local HTTP server did not start')
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'), args=['--no-sandbox'])
            routes = [('home', '.quality-stats'), ('map', '#results .school'),
                      ('compare', '#picker-results .picker-option'), ('method', '.research-weights')]
            routes += [('method/' + chapter, '#chapter-title') for chapter in
                       ('framework', 'measures', 'audit', 'publishers', 'release', 'full-document')]
            for width, height in [(1440,900), (390,844)]:
                page = browser.new_page(viewport={'width':width, 'height':height}, reduced_motion='reduce')
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' and 'Content Security Policy' in msg.text else None)
                page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/') else route.abort())
                response = page.goto(origin + '/', wait_until='domcontentloaded')
                assert response and response.ok
                assert 'script-src' in response.headers['content-security-policy']
                for route, selector in routes:
                    page.evaluate('(r)=>location.hash=r', route)
                    page.locator(selector).first.wait_for()
                    page.wait_for_timeout(150)
                    bad = page.evaluate('''()=>[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible' && !e.closest('svg') && (e.matches('input,select,textarea,button') || [...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())) && (parseFloat(getComputedStyle(e).fontSize)<(innerWidth<=767?13:14) || parseFloat(getComputedStyle(e).fontSize)>(innerWidth<=767?30:48))).map(e=>[e.tagName,e.textContent.slice(0,60),getComputedStyle(e).fontSize])''')
                    assert not bad, (width, route, bad)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (width, route)
                    assert not errors, (width, route, errors)
                    print('PASS HTTP', width, route, flush=True)
                page.close()
            browser.close()
        print('PASS 20 local HTTP origin checks', flush=True)
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait()


if __name__ == '__main__':
    run()
