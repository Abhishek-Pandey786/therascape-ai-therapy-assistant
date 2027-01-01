"""A real browser against the built app. See README.md in this folder."""
import os
import socket
import subprocess
import sys
import time
import urllib.request
from itertools import count
from pathlib import Path

import pytest
from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
FRONTEND = HERE.parent / 'frontend'
AXE = FRONTEND / 'node_modules' / 'axe-core' / 'axe.min.js'


def free_port():
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        return probe.getsockname()[1]


# A new one each run, so a run can never reach a server left over from another
PORT = free_port()
ORIGIN = f'http://127.0.0.1:{PORT}'
PASSWORD = 'made-up-pass-1'

SIZES = {
    'phone': {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True},
    'desktop': {'viewport': {'width': 1280, 'height': 800}},
}
numbers = count(1)


@pytest.fixture(scope='session')
def server():
    if not (FRONTEND / 'dist' / 'index.html').is_file() or not AXE.is_file():
        pytest.fail('Run "npm ci" and "npm run build" in TherScape1/frontend first.')
    process = subprocess.Popen([sys.executable, str(HERE / 'serve.py'), str(PORT)],
                               stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            assert process.poll() is None, 'The test server stopped while starting.'
            try:
                urllib.request.urlopen(f'{ORIGIN}/app/', timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        yield ORIGIN
    finally:
        process.stdin.close()  # serve.py exits on this
        process.wait(10)


@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as playwright:
        # Edge is already on Windows; BROWSER_CHANNEL=chromium uses Playwright's own
        browser = playwright.chromium.launch(channel=os.environ.get('BROWSER_CHANNEL', 'msedge'))
        yield browser
        browser.close()


@pytest.fixture
def open_page(server, browser):
    """A fresh visitor. Any error thrown in the page fails the test."""
    contexts, errors = [], []

    def open_(size='desktop', **options):
        # Without motion, nothing is checked halfway through fading in
        context = browser.new_context(**{**SIZES[size], 'reduced_motion': 'reduce', **options})
        contexts.append(context)
        # Nothing outside this machine: video pictures and players stay blank
        context.route(lambda url: not url.startswith(server), lambda route: route.abort())
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        return page

    yield open_
    for context in contexts:
        context.close()
    assert errors == []


@pytest.fixture(params=SIZES)
def page(request, open_page):
    return open_page(request.param)


@pytest.fixture
def account():
    return {'name': 'Sam Tester', 'email': f'sam{next(numbers)}@example.com', 'password': PASSWORD}


def check(page):
    """No accessibility violations that axe can find, and nothing off the side."""
    if not page.evaluate('!!window.axe'):
        page.add_script_tag(path=str(AXE))
    found = page.evaluate('''async () => (await axe.run(document)).violations
        .map((v) => `${v.id}: ${v.help} ${v.nodes.map((n) => n.target).join(' ')}`)''')
    assert found == []
    assert page.evaluate('''() => [document.documentElement, document.querySelector('.scroll')]
        .every((box) => !box || box.scrollWidth <= box.clientWidth)''')


def heading(page, name):
    expect(page.get_by_role('heading', level=1, name=name)).to_be_attached()
    expect(page).to_have_title(f'{name} · TheraScape')


def start_demo(page):
    page.goto(f'{ORIGIN}/app/demo')
    page.get_by_label('Your name').fill('Guest Tester')
    page.get_by_role('button', name='Start demo').click()
    heading(page, 'Chat')


def send(page, words):
    box = page.get_by_label('Your message')
    box.fill(words)
    box.press('Enter')
