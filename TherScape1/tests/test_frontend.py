"""Flask serves the built React app at /, and sends the earlier addresses to it."""
import pytest


@pytest.fixture
def built(client, tmp_path):
    (tmp_path / 'assets').mkdir()
    (tmp_path / 'index.html').write_text('<title>new app</title>', encoding='utf-8')
    (tmp_path / 'assets' / 'main.js').write_text('console.log(1)', encoding='utf-8')
    client.application.config['FRONTEND_DIST'] = tmp_path
    return client


@pytest.mark.parametrize('path', ['/', '/chat', '/demo', '/login', '/help', '/mood', '/calm/breathing'])
def test_every_page_address_gets_the_app_without_signing_in(built, path):
    response = built.get(path)

    assert response.status_code == 200
    assert b'new app' in response.data
    assert response.headers['Cache-Control'] == 'no-cache'


@pytest.mark.parametrize('old, new', [
    ('/auth', '/login'), ('/auth/login', '/login'), ('/auth/register', '/register'),
    ('/auth?mode=login&email=sam%40example.com', '/login'),
    ('/coping-strategies', '/calm/coping'), ('/breathing-exercises', '/calm/breathing'),
    ('/mindfulness', '/calm/mindfulness'), ('/crisis', '/help'), ('/dashboard', '/mood'),
    ('/logout', '/welcome'),
    ('/app', '/'), ('/app/', '/'), ('/app/chat', '/chat'), ('/app/calm/breathing', '/calm/breathing'),
    ('/app/help?from=bookmark', '/help?from=bookmark'),
])
def test_earlier_addresses_are_redirected(built, old, new):
    response = built.get(old)

    assert response.status_code == 302
    assert response.headers['Location'] == new


@pytest.mark.parametrize('path', ['/app//example.com', '/app/%2F%2Fexample.com',
                                  '/app/%5C%5Cexample.com', '/app/%09/example.com'])
def test_the_app_redirect_stays_on_this_site(built, path):
    response = built.get(path, follow_redirects=False)

    # Some are served as a page with no redirect at all; a redirect must not name another site
    location = response.headers.get('Location', '/')
    assert location.startswith('/') and not location.startswith(('//', '/\\', '/\t'))


@pytest.mark.parametrize('method', ['get', 'post', 'put', 'delete'])
@pytest.mark.parametrize('path', ['/api', '/api/nothing', '/api/auth/nothing'])
def test_unknown_api_addresses_are_json_404s(built, method, path):
    response = getattr(built, method)(path)

    assert response.status_code == 404
    assert response.get_json() == {'success': False, 'message': 'Not found'}


def test_an_api_route_still_refuses_the_wrong_method(built):
    assert built.get('/api/login').status_code == 405


def test_chat_messages_still_go_to_the_api(built):
    assert built.post('/chat', json={'message': 'I want to kill myself'}).get_json()['crisis'] is True


def test_built_files_are_served(built):
    assert built.get('/assets/main.js').data == b'console.log(1)'


@pytest.mark.parametrize('path', ['/assets/gone.js', '/sounds/forest.mp3'])
def test_a_missing_file_is_not_replaced_by_the_page(built, path):
    assert built.get(path).status_code == 404


@pytest.mark.parametrize('path', ['/../config.py', '/..%2f..%2fconfig.py', '/%2e%2e/%2e%2e/.env',
                                  '/..%5c..%5cconfig.py', '/app/../config.py'])
def test_files_outside_the_build_are_not_served(built, path):
    response = built.get(path)

    assert b'SECRET_KEY' not in response.data


def test_without_a_build_it_says_what_to_run_and_who_to_call(client, tmp_path):
    client.application.config['FRONTEND_DIST'] = tmp_path

    response = client.get('/help')

    assert response.status_code == 503
    assert b'npm run build' in response.data
    assert b'14416' in response.data
