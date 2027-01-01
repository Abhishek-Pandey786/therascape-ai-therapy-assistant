"""Flask serves the built React app at /app/."""
import pytest


@pytest.fixture
def built(client, tmp_path):
    (tmp_path / 'assets').mkdir()
    (tmp_path / 'index.html').write_text('<title>new app</title>', encoding='utf-8')
    (tmp_path / 'assets' / 'main.js').write_text('console.log(1)', encoding='utf-8')
    client.application.config['FRONTEND_DIST'] = tmp_path
    return client


@pytest.mark.parametrize('path', ['/app/', '/app/chat', '/app/calm/breathing'])
def test_every_page_address_gets_the_app(built, path):
    response = built.get(path)

    assert response.status_code == 200
    assert b'new app' in response.data
    assert response.headers['Cache-Control'] == 'no-cache'


def test_built_files_are_served(built):
    assert built.get('/app/assets/main.js').data == b'console.log(1)'


def test_a_missing_file_is_not_replaced_by_the_page(built):
    assert built.get('/app/assets/gone.js').status_code == 404


def test_a_missing_sound_file_is_not_replaced_by_the_page(built):
    assert built.get('/app/sounds/forest.mp3').status_code == 404


@pytest.mark.parametrize('path', ['/app/../config.py', '/app/..%2f..%2fconfig.py',
                                  '/app/%2e%2e/%2e%2e/.env'])
def test_files_outside_the_build_are_not_served(built, path):
    response = built.get(path)

    assert b'SECRET_KEY' not in response.data


def test_without_a_build_it_says_what_to_run(client, tmp_path):
    client.application.config['FRONTEND_DIST'] = tmp_path

    response = client.get('/app/')

    assert response.status_code == 503
    assert b'npm run build' in response.data


def test_app_without_the_slash_is_redirected(built):
    assert built.get('/app').headers['Location'].endswith('/app/')


def test_the_current_pages_are_unchanged(built):
    assert b'new app' not in built.get('/').data
