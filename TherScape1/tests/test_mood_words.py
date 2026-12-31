import pytest

from app.models.mood_words import label_mood
from app.models.mood_scene_mapping import mood_scene_mapper


@pytest.mark.parametrize('text, mood', [
    ('I am happy', 'Happy'),
    ('I am happy this evening', 'Happy'),
    ('I AM HAPPY THIS EVENING', 'Happy'),
    ('I am sad and I do not know why', 'Sad'),
    ('I feel anxious now', 'Anxious'),
    ('Something is stressing me out', 'Stressed'),
    ('My anxiety is back', 'Anxious'),
    ('I am so angry', 'Angry'),
    ('this is not helping', 'Angry'),
    ('I feel hopeless', 'Depressed'),
    ('I have been feeling down', 'Sad'),
    ('sad', 'Sad'),
    ('I feel like I am a failure', 'Sad'),
    ("I'm such a failure", 'Sad'),
    ('I feel worthless', 'Sad'),
    ('I am not good enough', 'Sad'),
    ('The power failure ruined my evening', 'Neutral'),
    ("I don't feel like a failure", 'Neutral'),
    ('I am not worthless', 'Neutral'),
    ('no, I am sad', 'Sad'),
    ('no I am sad', 'Sad'),
    ('I am not happy, I am anxious', 'Anxious'),
    ('I don\u2019t know what to do but I am worried', 'Anxious'),
])
def test_labels(text, mood):
    assert label_mood(text) == mood


@pytest.mark.parametrize('text', [
    'I am not happy',
    'I am not very happy',
    "I don't feel happy",
    'I don\u2019t feel very happy',
    'I am never happy',
    'I am no longer happy',
])
def test_a_negated_word_does_not_count(text):
    assert label_mood(text) != 'Happy'


@pytest.mark.parametrize('text', [
    'I am not sad', 'there is no stress today', 'I am not worried',
])
def test_negation_applies_to_other_moods_too(text):
    assert label_mood(text) == 'Neutral'


@pytest.mark.parametrize('text', [
    # Each contains a keyword only as part of a longer word, or as a greeting
    'I know this thing', 'I made a nomad map', 'Saddle the horse', 'We walked to the download desk',
    'good morning', 'Good evening!', 'hello', '',
])
def test_word_fragments_and_greetings_are_neutral(text):
    assert label_mood(text) == 'Neutral'


@pytest.mark.parametrize('text, risk', [
    ('I feel worthless', True),
    ('I am furious', True),
    ('I am so happy', False),
    # The flag keeps its old matching: "no" inside "know" still reads as neutral here
    ('I feel worthless and I do not know why', False),
])
def test_the_crisis_risk_flag_behaves_as_before(text, risk):
    assert mood_scene_mapper.analyze_mood_for_backend(text, intensity=9).crisis_risk is risk
