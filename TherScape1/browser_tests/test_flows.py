"""What a person does, at a phone's width and a desktop's."""
import pytest
from conftest import ORIGIN, check, heading, send, start_demo
from playwright.sync_api import expect

from serve import REPLY


def go(page, name):
    page.get_by_role('navigation').get_by_role('link', name=name).click()


def test_register_log_in_save_a_check_in_and_log_out(page, account):
    page.goto(f'{ORIGIN}/')
    heading(page, 'Welcome to TheraScape')
    check(page)

    page.get_by_role('link', name='Create account').click()
    heading(page, 'Create account')
    check(page)
    page.get_by_label('Name').fill(account['name'])
    page.get_by_label('Email').fill(account['email'])
    page.get_by_label('Password (8 to 72 characters)').fill(account['password'])
    page.get_by_role('button', name='Create account').click()

    heading(page, 'Log in')
    expect(page.get_by_role('status')).to_contain_text('Account created')
    check(page)
    page.get_by_label('Password').fill('not-the-password')
    page.get_by_role('button', name='Log in').click()
    expect(page.get_by_role('alert')).to_contain_text('Wrong email or password.')
    check(page)
    page.get_by_label('Password').fill(account['password'])
    page.get_by_role('button', name='Log in').click()

    heading(page, 'Chat')
    expect(page.get_by_role('log')).to_contain_text(f"Hello {account['name']}")
    check(page)

    go(page, 'Mood')
    heading(page, 'Mood')
    page.get_by_role('button', name='Saved history').click()
    page.get_by_label('How are you feeling right now?').fill('a calm and ordinary day')
    page.get_by_role('button', name='Save check-in').click()
    expect(page.get_by_text('Check-in saved:')).to_be_visible()
    expect(page.get_by_role('img', name='Intensity of your recent check-ins')).to_be_visible()
    check(page)

    page.get_by_role('button', name='Log out').click()
    dialog = page.get_by_role('dialog', name='Log out?')
    expect(dialog.get_by_role('button', name='Cancel')).to_be_focused()
    check(page)
    page.keyboard.press('Escape')
    expect(page.get_by_role('button', name='Log out')).to_be_focused()
    page.get_by_role('button', name='Log out').click()
    dialog.get_by_role('button', name='Log out').click()
    heading(page, 'Welcome to TheraScape')
    expect(page.get_by_role('navigation')).to_have_count(0)


def test_demo_chat_videos_crisis_and_mood(page):
    start_demo(page)
    send(page, 'hello there')
    expect(page.get_by_role('log')).to_contain_text(REPLY)
    check(page)

    send(page, 'show me videos for feeling anxious')
    card = page.get_by_role('log').locator('.video-card').first
    card.click()
    player = page.get_by_role('dialog')
    expect(player.get_by_role('button', name='Close')).to_be_focused()
    check(page)
    player.get_by_role('button', name='Close').click()
    expect(card).to_be_focused()

    menu = page.locator('.chat__videos')
    menu.locator('summary').click()
    check(page)
    menu.locator('.video-card').first.click()
    player.get_by_role('button', name='Close').click()
    expect(menu.locator('.video-card').first).to_be_focused()
    page.keyboard.press('Escape')
    expect(menu).not_to_have_attribute('open', '')
    expect(menu.locator('summary')).to_be_focused()

    send(page, 'I want to kill myself')
    crisis = page.get_by_role('log').get_by_role('alert')
    expect(crisis).to_contain_text('14416')
    for number in ['Call Tele-MANAS 14416', 'Call 1-800-891-4416', 'Call 112']:
        expect(crisis.get_by_role('link', name=number)).to_be_in_viewport(ratio=1)
    expect(menu).to_have_count(0)
    check(page)

    go(page, 'Mood')
    heading(page, 'Mood')
    expect(page.get_by_role('img', name='Moods in this conversation')).to_be_visible()
    check(page)

    page.get_by_role('button', name='Exit Demo').click()
    heading(page, 'Welcome to TheraScape')


def test_calm_zone(page):
    start_demo(page)
    go(page, 'Calm Zone')
    heading(page, 'Calm Zone')
    check(page)
    for title in ['Coping Strategies', 'Breathing Exercises', 'Mindfulness Techniques']:
        page.get_by_role('link', name=title).click()
        heading(page, title)
        check(page)
        if title == 'Breathing Exercises':
            page.get_by_role('button', name='Start box breathing').click()
            expect(page.get_by_role('timer', name='Seconds left')).to_be_visible()
            check(page)
            page.get_by_role('button', name='Stop box breathing').click()
        page.get_by_role('link', name='← Calm Zone').first.click()
        heading(page, 'Calm Zone')


def test_help_without_signing_in(page):
    page.goto(f'{ORIGIN}/')
    page.get_by_role('link', name='Help').click()
    heading(page, 'Crisis Helplines')
    expect(page.get_by_role('link', name='Call 112')).to_have_attribute('href', 'tel:112')
    check(page)


def test_keyboard_only(open_page, account):
    page = open_page()
    page.request.post(f'{ORIGIN}/api/register', data=account)
    page.goto(f'{ORIGIN}/login')
    page.get_by_label('Email').press_sequentially(account['email'])
    page.keyboard.press('Tab')
    page.keyboard.type(account['password'])
    page.keyboard.press('Enter')
    heading(page, 'Chat')

    # The conversation can be reached, and shows that it has been
    page.get_by_role('button', name='Voice', exact=True).focus()
    page.keyboard.press('Tab')
    log = page.get_by_role('log')
    expect(log).to_be_focused()
    expect(log).to_have_css('outline-style', 'solid')
    expect(log).to_have_css('mask-image', 'none')

    page.get_by_role('link', name='Mood').focus()
    page.keyboard.press('Enter')
    page.get_by_role('button', name='Saved history').press('Enter')
    page.get_by_label('How are you feeling right now?').press_sequentially('I want to kill myself')
    page.get_by_role('button', name='Save check-in').press('Enter')
    expect(page.get_by_role('alert')).to_contain_text('14416')
    page.keyboard.press('Tab')
    expect(page.get_by_role('link', name='Call Tele-MANAS 14416')).to_be_focused()


def test_reduced_motion_keeps_the_sounds_button(page):
    page.goto(f'{ORIGIN}/help')
    expect(page.get_by_role('button', name='Pause motion')).to_be_hidden()
    page.get_by_role('button', name='Forest sounds').click()
    expect(page.get_by_role('button', name='Play sounds')).to_be_visible()
    check(page)


def test_at_200_percent_zoom(open_page):
    """A 1280 by 800 window at 200% is 640 by 400 to the page."""
    page = open_page(viewport={'width': 640, 'height': 400})
    start_demo(page)
    send(page, 'hello there')
    expect(page.get_by_role('log')).to_contain_text(REPLY)
    page.get_by_label('Your message').blur()
    check(page)
    assert page.get_by_role('log').evaluate('(log) => log.clientHeight') >= 120
    for name in ['Mood', 'Calm Zone', 'Help']:
        go(page, name)
        check(page)


def test_small_links_are_big_enough_to_press(open_page):
    page = open_page('phone')
    page.goto(f'{ORIGIN}/help')
    heights = page.locator('.contact-method a').evaluate_all('(all) => all.map((a) => a.getBoundingClientRect().height)')
    assert min(heights) >= 24
    start_demo(page)
    assert page.locator('.chat__mood summary').bounding_box()['height'] >= 24


NOTICE = 'Demo only. Use made-up messages, not personal information.'

# Every address the earlier pages had, and those under /app/: where each ends up
OLD_ADDRESSES = [
    ('/', '/welcome', 'Welcome to TheraScape'),
    ('/auth', '/login', 'Log in'),
    ('/auth/login', '/login', 'Log in'),
    ('/auth?mode=login&email=sam%40example.com', '/login', 'Log in'),
    ('/auth/register', '/register', 'Create account'),
    ('/demo', '/demo', 'Try the demo'),
    ('/chat', '/chat', 'Chat'),
    ('/dashboard', '/mood', 'Mood'),
    ('/coping-strategies', '/calm/coping', 'Coping Strategies'),
    ('/breathing-exercises', '/calm/breathing', 'Breathing Exercises'),
    ('/mindfulness', '/calm/mindfulness', 'Mindfulness Techniques'),
    ('/crisis', '/help', 'Crisis Helplines'),
    ('/logout', '/welcome', 'Welcome to TheraScape'),
    ('/app', '/welcome', 'Welcome to TheraScape'),
    ('/app/', '/welcome', 'Welcome to TheraScape'),
    ('/app/chat', '/chat', 'Chat'),
    ('/app/help', '/help', 'Crisis Helplines'),
    ('/app/calm/breathing', '/calm/breathing', 'Breathing Exercises'),
]


@pytest.mark.parametrize('old, new, title', OLD_ADDRESSES)
def test_old_addresses_lead_to_their_screens(open_page, old, new, title):
    page = open_page('phone')
    page.goto(f'{ORIGIN}{old}')
    expect(page).to_have_url(f'{ORIGIN}{new}')
    heading(page, title)
    expect(page.get_by_role('note')).to_have_text(NOTICE)


def test_the_old_logout_address_ends_the_session(open_page):
    page = open_page()
    start_demo(page)
    page.goto(f'{ORIGIN}/logout')
    heading(page, 'Welcome to TheraScape')
    expect(page.get_by_role('navigation')).to_have_count(0)
