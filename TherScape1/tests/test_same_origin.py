"""The pages and the API are served from one origin, so no other origin gets access."""
import pytest

OTHER_ORIGIN = {'Origin': 'http://localhost:3000'}


@pytest.mark.parametrize('method, path', [
    ('get', '/api/health'), ('options', '/chat'), ('options', '/api/login'),
])
def test_no_cross_origin_headers(client, method, path):
    response = getattr(client, method)(path, headers={**OTHER_ORIGIN,
                                                      'Access-Control-Request-Method': 'POST'})

    assert not [name for name in response.headers.keys() if name.lower().startswith('access-control-')]


def test_the_session_cookie_is_not_sent_on_cross_site_posts(client):
    response = client.post('/api/start-demo', json={'name': 'Tester'})

    cookie = response.headers['Set-Cookie']
    assert 'SameSite=Lax' in cookie
    assert 'HttpOnly' in cookie
