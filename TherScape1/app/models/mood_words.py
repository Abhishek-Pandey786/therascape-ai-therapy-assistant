"""Keyword mood labels: whole words and phrases, with simple negation.

This only labels mood. Crisis detection is separate, in crisis.py.
It is a rough rule of thumb: sarcasm and complex sentences will fool it.
"""
import re

# Checked in this order; the first label with a match wins
_KEYWORDS = [
    ('Angry', [
        'not helping', 'not understanding', 'already said', 'told you', 'going anywhere',
        'not working', 'frustrated', 'frustrating', 'angry', 'mad', 'annoyed', 'annoying',
        'irritated', 'pissed', 'furious',
    ]),
    ('Anxious', [
        'anxious', 'anxiety', 'nervous', 'worry', 'worried', 'worries', 'worrying', 'scared',
        'fear', 'panic', 'panicking', 'panicked', 'terrified', 'overwhelming', 'presentation',
        'meeting', 'performance',
    ]),
    ('Stressed', [
        'stress', 'stressed', 'stressing', 'stressful', 'overwhelmed', 'pressure', 'burden',
        'exhausted', 'tired', 'overworked', 'workload', 'deadline', 'deadlines', 'demanding',
        'boss',
    ]),
    ('Depressed', [
        'hopeless', 'no point', 'empty', 'nothing matters', 'end it all', "can't go on",
        'meaningless', 'depressed', 'depression', 'despair',
    ]),
    ('Sad', [
        'sad', 'sadness', 'unhappy', 'feel down', 'feeling down', 'am down', "i'm down",
        'so down', 'really down', 'feel blue', 'feeling blue', 'miserable', 'disappointed',
        'devastated', 'heartbroken', 'lonely', 'relationship ended', 'breakup', 'broke up',
        'worthless', 'useless', 'i am a failure', "i'm a failure", 'im a failure',
        'like a failure', 'such a failure', 'complete failure', 'total failure',
        'not good enough', 'hate myself',
    ]),
    ('Happy', [
        'happy', 'joy', 'great', 'wonderful', 'excited', 'amazing', 'fantastic', 'love',
        'loved', 'awesome', 'thrilled', 'delighted', 'pleased', 'good', 'doing well',
        'feel well', 'feeling well',
    ]),
    ('Anxious', [
        'trouble sleeping', "can't sleep", 'cannot sleep', 'insomnia', 'sleep problems',
        'keep thinking', 'racing thoughts', 'mind racing',
    ]),
]

# "not happy", "don't feel very happy": a negator up to three words before a keyword
_NEGATORS = {'not', 'never', "don't", 'dont', "doesn't", "didn't", "isn't", "wasn't",
             "aren't", "ain't", 'hardly', 'without'}
_NEGATION_REACH = 3

# A negation does not carry across these
_CLAUSE_BREAKS = re.compile(r"[.,;:!?]|\b(?:but|and|because|though)\b")
# Greetings say nothing about mood
_GREETINGS = re.compile(r"\bgood (?:morning|afternoon|evening|night)\b")


def _negated(words, start):
    before = words[max(0, start - _NEGATION_REACH):start]
    # "no" only counts right before the word: "no stress", not "no I am sad"
    return (any(word in _NEGATORS for word in before)
            or before[-1:] == ['no'] or before[-2:] == ['no', 'longer'])


def _contains(words, phrase):
    size = len(phrase)
    return any(words[i:i + size] == phrase and not _negated(words, i)
               for i in range(len(words) - size + 1))


def label_mood(text):
    """Return Angry, Anxious, Stressed, Depressed, Sad, Happy or Neutral."""
    lowered = str(text or '').lower().replace('\u2019', "'")
    clauses = [re.findall(r"[a-z']+", clause)
               for clause in _CLAUSE_BREAKS.split(_GREETINGS.sub(' ', lowered))]
    for label, phrases in _KEYWORDS:
        if any(_contains(words, phrase.split()) for words in clauses for phrase in phrases):
            return label
    return 'Neutral'
