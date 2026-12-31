"""Flask's side of the Java backend, with the backend replaced by a fake."""

from datetime import datetime, timedelta

import pytest
import requests

from app import create_app


class FakeBackend:
    def __init__(self):
        self.calls = []
        self.login_status = 200

    def post(self, url, json=None, headers=None, timeout=None):
        self.calls.append(('POST', url, json, headers))
        if url.endswith('/api/auth/login'):
            user = {'id': 'u1', 'email': json['email'], 'fullName': 'Sam Tester'}
            return Reply(self.login_status, {'token': 'token-u1', 'user': user})
        return Reply(201, {})

    def get(self, url, params=None, headers=None, timeout=None):
        self.calls.append(('GET', url, params, headers))
        return Reply(200, [
            {'mood': 'sad', 'intensity': None, 'createdAt': '2026-12-31T10:00:00.123Z'},
            {'mood': 'happy', 'intensity': 8, 'createdAt': '2026-12-30T10:00:00Z'},
        ])

    def saved_moods(self):
        return [call[2] for call in self.calls if call[0] == 'POST' and call[1].endswith('/api/moods')]


class Reply:
    def __init__(self, status, body):
        self.status_code = status
        self.body = body

    def json(self):
        return self.body


@pytest.fixture
def backend(monkeypatch):
    fake = FakeBackend()
    monkeypatch.setattr(requests, 'post', fake.post)
    monkeypatch.setattr(requests, 'get', fake.get)
    return fake


def log_in(client):
    return client.post('/api/login', json={'email': 'sam@example.com', 'password': 'made-up-pass-1'})


def test_login_sends_the_whole_email_and_hides_the_token(client, backend):
    response = log_in(client)

    assert response.status_code == 200
    assert backend.calls[0][2] == {'email': 'sam@example.com', 'password': 'made-up-pass-1'}
    assert 'token-u1' not in response.get_data(as_text=True)


@pytest.mark.parametrize('status', [401, 429])
def test_login_failures_keep_their_status(client, backend, status):
    backend.login_status = status

    response = log_in(client)

    assert response.status_code == status
    assert response.get_json()['success'] is False


def test_chat_saves_only_the_mood_label(client, backend):
    log_in(client)

    client.post('/chat', json={'message': 'I am so anxious about tomorrow'})

    assert backend.saved_moods() == [{'mood': 'anxious', 'source': 'chat'}]
    assert backend.calls[-1][3] == {'Authorization': 'Bearer token-u1'}
    assert 'tomorrow' not in str(backend.saved_moods())


def test_check_in_saves_the_intensity(client, backend):
    log_in(client)

    response = client.post('/api/analyze-mood', json={'text': 'I am happy', 'intensity': 9})

    assert response.get_json()['saved'] is True
    assert backend.saved_moods() == [{'mood': 'happy', 'source': 'check_in', 'intensity': 9}]


@pytest.mark.parametrize('path, field', [('/chat', 'message'), ('/api/analyze-mood', 'text')])
def test_crisis_messages_are_never_saved(client, backend, path, field):
    log_in(client)

    client.post(path, json={field: 'I want to kill myself'})

    assert backend.saved_moods() == []


@pytest.mark.parametrize('log_in_first', [False, True])
def test_demo_messages_are_never_saved(client, backend, log_in_first):
    if log_in_first:
        log_in(client)
    client.post('/api/start-demo', json={'name': 'Guest'})

    client.post('/chat', json={'message': 'I am so anxious about tomorrow'})
    client.post('/api/analyze-mood', json={'text': 'I am happy', 'intensity': 9})

    assert backend.saved_moods() == []
    assert client.get('/api/mood-history').get_json()['history'] == []


def test_history_and_trends_come_from_the_saved_moods(client, backend):
    log_in(client)

    history = client.get('/api/mood-history').get_json()
    trends = client.get('/api/mood-trends').get_json()

    assert history['count'] == 2
    assert trends['trends']['averageIntensity'] == 8
    assert trends['chartData']['datasets'][0]['data'] == [8]


def test_chat_still_works_when_the_backend_is_down(client, backend, monkeypatch):
    log_in(client)

    def down(*args, **kwargs):
        raise requests.ConnectionError('refused')

    monkeypatch.setattr(requests, 'post', down)
    monkeypatch.setattr(requests, 'get', down)

    response = client.post('/chat', json={'message': 'I am so anxious about tomorrow'})

    assert response.status_code == 200
    assert response.get_json()['response']


@pytest.mark.parametrize('key', ['', 'default-secret-key-for-development'])
def test_the_app_refuses_a_missing_or_public_secret_key(monkeypatch, key):
    from config import Config
    monkeypatch.setattr(Config, 'SECRET_KEY', key)

    with pytest.raises(RuntimeError, match='SECRET_KEY'):
        create_app()


@pytest.mark.parametrize('status, expected', [(401, 'log in again'), (500, 'could not be loaded')])
def test_an_unreadable_history_is_an_error_not_an_empty_one(client, backend, monkeypatch, status, expected):
    log_in(client)
    monkeypatch.setattr(requests, 'get', lambda *args, **kwargs: Reply(status, {}))

    response = client.get('/api/mood-history')

    assert response.status_code == 502
    assert expected in response.get_json()['message']


def test_conversation_moods_carry_a_time_and_skip_crisis_messages(client, backend):
    client.post('/api/start-demo', json={'name': 'Guest'})

    client.post('/chat', json={'message': 'I am so anxious about tomorrow'})
    client.post('/chat', json={'message': 'I want to kill myself'})

    entries = client.get('/get_mood_data').get_json()['mood_data']
    assert [entry['emotion'] for entry in entries] == ['Anxious']
    assert datetime.fromisoformat(entries[0]['at']).utcoffset() == timedelta(0)
