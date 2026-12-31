"""The chat page script, run in a real browser.

Skipped unless Playwright is installed (pip install playwright) with a browser:
its own Chromium (playwright install chromium) or Microsoft Edge.
"""
from pathlib import Path

import pytest

sync_api = pytest.importorskip('playwright.sync_api')

MAIN_JS = Path(__file__).parents[1] / 'app' / 'static' / 'js' / 'main.js'
PAGE = """<div id="chatMessages"></div>
<form id="chatForm"><input id="userMessage"></form>"""


@pytest.fixture
def no_network():
    """Replaces the socket block: Playwright needs a local socket to start."""


def launch(playwright):
    for options in ({}, {'channel': 'msedge'}):
        try:
            return playwright.chromium.launch(**options)
        except sync_api.Error:
            pass
    pytest.skip('no browser for Playwright')


def send_sixth_message(reply):
    with sync_api.sync_playwright() as playwright:
        browser = launch(playwright)
        page = browser.new_page()
        page.set_content(PAGE)
        page.add_script_tag(path=str(MAIN_JS))
        page.evaluate("""reply => {
            window.fetch = async () => ({ json: async () => reply });
            userMessageCount = 5;
            initializeChat();
        }""", reply)
        page.fill('#userMessage', 'sixth message')
        page.press('#userMessage', 'Enter')
        page.wait_for_timeout(3500)
        messages = page.eval_on_selector_all(
            '#chatMessages p:not(.crisis-calls)', 'ps => ps.map(p => p.textContent)')
        browser.close()
    return messages


def test_the_check_in_follows_the_reply():
    messages = send_sixth_message({'success': True, 'response': 'the reply'})

    assert messages[:2] == ['sixth message', 'the reply']
    assert len(messages) == 3


def test_no_check_in_after_a_crisis_reply():
    messages = send_sixth_message({'success': True, 'crisis': True, 'response': 'helplines'})

    assert messages == ['sixth message', 'helplines']


def test_voice_replies_keep_their_video_cards():
    with sync_api.sync_playwright() as playwright:
        browser = launch(playwright)
        page = browser.new_page()
        page.set_content(PAGE)
        page.add_script_tag(path=str(MAIN_JS))
        videos = page.evaluate("""async () => {
            window.fetch = async () => ({ json: async () =>
                ({ success: true, response: 'below', videos: [{ id: 'abc' }] }) });
            let attached;
            window.addMessageToChat = (sender, message, emotion, videos) => { attached = videos; };
            await getBotResponseWithVoice('send me a video');
            return attached;
        }""")
        browser.close()

    assert videos == [{'id': 'abc'}]


def test_the_mood_panel_lists_only_real_messages():
    """Nothing on page load, one entry per ordinary reply, none for a crisis."""
    with sync_api.sync_playwright() as playwright:
        browser = launch(playwright)
        page = browser.new_page()
        page.set_content(PAGE + '<div id="currentMoodName"></div><div id="moodTimeline"></div>')
        page.add_script_tag(path=str(MAIN_JS))
        page.evaluate("""() => {
            window.fetch = async (url, options) => ({ json: async () =>
                JSON.parse(options.body).message === 'crisis'
                    ? { success: true, crisis: true, response: 'helplines' }
                    : { success: true, response: 'ok', emotion: 'Sad' } });
            initializeMoodDisplay();
            initializeChat();
        }""")
        page.wait_for_timeout(1500)
        entries = page.locator('#moodTimeline .mood-timeline-name')
        on_load = entries.all_text_contents()

        for message in ('first', 'crisis', 'second'):
            page.fill('#userMessage', message)
            page.press('#userMessage', 'Enter')
            page.wait_for_timeout(2500)
        after = entries.all_text_contents()
        browser.close()

    assert on_load == []
    assert after == ['Sad', 'Sad']
