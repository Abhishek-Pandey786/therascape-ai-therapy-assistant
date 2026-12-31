import pytest

from app.models import therapy_bot
from app.models.links import strip_links


@pytest.mark.parametrize('reply, cleaned', [
    ('Watch https://www.youtube.com/watch?v=abc123 tonight.', 'Watch tonight.'),
    ('Try this: https://youtu.be/abc123', 'Try this.'),
    ('See www.example.org/calm.', 'See.'),
    ('Go to youtube.com/watch?v=abc, then rest.', 'Go to, then rest.'),
    ('Here is [a calming video](https://youtu.be/abc) for you.', 'Here is a calming video for you.'),
    ('A breathing video (https://youtu.be/abc) may help.', 'A breathing video may help.'),
    ('HTTP://EXAMPLE.COM', ''),
])
def test_links_are_removed(reply, cleaned):
    assert strip_links(reply) == cleaned


@pytest.mark.parametrize('reply', [
    'Breathe in for 4.5 seconds, e.g. slowly. Then rest.',
    'Call Tele-MANAS 14416 or 1-800-891-4416, and 112 for emergencies.',
    'That sounds hard...\n\nWhat happened?',
    'Try this:\nbreathe slowly.',
])
def test_ordinary_text_is_untouched(reply):
    assert strip_links(reply) == reply


def test_a_link_from_the_model_never_reaches_the_chat(client, monkeypatch):
    monkeypatch.setattr(therapy_bot, 'api_configured', True)
    monkeypatch.setattr(therapy_bot, 'request_reply',
                        lambda prompt: 'That is hard. https://www.youtube.com/watch?v=made_up')

    data = client.post('/chat', json={'message': 'I had a long day'}).get_json()

    assert data['response'] == 'That is hard.'


def test_the_prompt_says_links_cannot_be_sent():
    assert 'You cannot send links or videos' in therapy_bot.THERAPIST_PROMPT
    assert 'Would you like me to share' not in therapy_bot.THERAPIST_PROMPT
