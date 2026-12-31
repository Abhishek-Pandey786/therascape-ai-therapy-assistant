import pytest

from app.models import therapy_bot
from app.models.video_talk import match_reply_to_cards, wants_videos


@pytest.mark.parametrize('message', [
    'Can you send me some videos?', 'show me a video', 'any videos for this', 'videos please',
    'I want another video', 'Do you have videos', 'video',
])
def test_video_requests_are_recognised(message):
    assert wants_videos(message)


@pytest.mark.parametrize('message', [
    'I watched a video yesterday', "please don't send videos", 'no more videos', 'I had a long day',
])
def test_other_messages_are_not_video_requests(message):
    assert not wants_videos(message)


@pytest.mark.parametrize('reply, attached, expected', [
    ("I can\u2019t recommend videos. How are you?", True, "How are you? I've put some videos below."),
    ('I am unable to share links or videos.', True, "I've put some videos below."),
    ('The videos are below. How are you?', True, 'The videos are below. How are you?'),
    ('Here are some videos for you. How are you?', False, 'How are you?'),
    ('That is hard. There is a video below.', False, 'That is hard.'),
    ('That is hard.\n\nWhat happened?', False, 'That is hard.\n\nWhat happened?'),
])
def test_reply_is_matched_to_the_cards(reply, attached, expected):
    assert match_reply_to_cards(reply, attached) == expected


@pytest.fixture
def model(monkeypatch):
    """A stand-in model that records the system prompt it was given."""
    seen = []

    def reply(prompt):
        seen.append(prompt[0]['content'])
        return 'I cannot recommend videos. Here is one below.'

    monkeypatch.setattr(therapy_bot, 'api_configured', True)
    monkeypatch.setattr(therapy_bot, 'request_reply', reply)
    return seen


def test_asking_for_videos_attaches_cards_every_time(client, model):
    for _ in range(2):
        data = client.post('/chat', json={'message': 'can you send me a video'}).get_json()

        assert data['videos']
        assert therapy_bot.CARDS_ATTACHED in model[-1]
        assert 'cannot' not in data['response']


def test_without_cards_the_reply_does_not_point_below(client, model):
    data = client.post('/chat', json={'message': 'I had a long day'}).get_json()

    assert data['videos'] == []
    assert therapy_bot.NO_CARDS in model[-1]
    assert 'below' not in data['response']
