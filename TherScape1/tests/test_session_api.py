"""GET /api/session tells the new front end who is using the app."""
import pytest

from app.services.auth_service import auth_service


@pytest.fixture
def account(monkeypatch):
    """A backend that accepts any login."""
    def login(email, password):
        from flask import session
        session['jwt_token'] = 'made-up-token'
        return {'success': True, 'user': {'id': 'u1', 'email': email, 'fullName': 'Sam Lee'}}

    monkeypatch.setattr(auth_service, 'login_user', login)


def who(client):
    return client.get('/api/session').get_json()


def log_in(client):
    client.post('/api/login', json={'email': 'sam@example.com', 'password': 'made-up-pass-1'})


def test_nobody_is_signed_in(client):
    assert who(client) == {'mode': 'none', 'name': None}


def test_demo(client):
    client.post('/api/start-demo', json={'name': 'Tester', 'gender': 'other'})

    assert who(client) == {'mode': 'demo', 'name': 'Tester'}


def test_logged_in_returns_the_name_and_nothing_secret(client, account):
    log_in(client)

    response = client.get('/api/session')

    assert response.get_json() == {'mode': 'user', 'name': 'Sam Lee'}
    assert response.headers['Cache-Control'] == 'no-store'


def test_a_demo_started_while_logged_in_is_a_demo(client, account):
    log_in(client)
    client.post('/api/start-demo', json={'name': 'Guest'})

    assert who(client) == {'mode': 'demo', 'name': 'Guest'}


def test_nobody_after_logout(client, account):
    log_in(client)
    client.post('/api/logout')

    assert who(client) == {'mode': 'none', 'name': None}
