"""The angry-or-depressed signal behind the backend analysis's crisis_risk flag.

These are the matching rules that flag has always used, fragments of words
included. They are kept apart from the mood labels (mood_words.py) so that
improving the labels cannot change crisis behaviour.
"""
_NEUTRAL = [
    'hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening',
    'how are you', "what's up", 'nothing much', 'not much', 'fine', 'okay',
    'ok', 'alright', 'sure', 'yes', 'no', 'maybe', 'i guess', 'can u respond',
]
_ANGRY = [
    'not helping', 'not understanding', 'already said', 'told you',
    'going anywhere', 'not working', 'frustrated', 'angry', 'mad',
    'annoyed', 'irritated', 'pissed', 'furious',
]
_ANXIOUS_OR_STRESSED = [
    'anxious', 'nervous', 'worry', 'worried', 'scared', 'fear', 'panic',
    'terrified', 'overwhelming', 'presentation', 'meeting', 'performance',
    'stress', 'stressed', 'overwhelmed', 'pressure', 'burden', 'exhausted',
    'tired', 'overworked', 'workload', 'deadline', 'demanding', 'boss',
]
_DEPRESSED = [
    'hopeless', 'no point', 'empty', 'nothing matters', 'end it all',
    "can't go on", 'worthless', 'meaningless', 'depressed', 'despair',
]


def looks_angry_or_depressed(text):
    lowered = str(text).lower().strip()

    def has(patterns):
        return any(pattern in lowered for pattern in patterns)

    if len(lowered) <= 3 or has(_NEUTRAL):
        return False
    if has(_ANGRY):
        return True
    return not has(_ANXIOUS_OR_STRESSED) and has(_DEPRESSED)
