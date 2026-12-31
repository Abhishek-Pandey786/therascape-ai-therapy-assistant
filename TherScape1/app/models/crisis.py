"""Keyword crisis check that runs in code, before any AI call or mood processing.

It favours false alarms over misses ("I am not suicidal" still matches).
English only; it cannot catch every way of saying something.
"""
import re

CRISIS_REPLY = (
    "I'm really glad you told me. What you're feeling matters, and you don't have to "
    "face it alone. Please talk to someone who can help right now:\n\n"
    "Tele-MANAS (free, 24x7): 14416 or 1-800-891-4416\n"
    "Emergency: 112\n\n"
    "If you have taken something or are hurt, call 112 or go to the nearest hospital now. "
    "If you can, reach out to someone you trust and ask them to stay with you."
)

HELPLINE_NOTE = (
    "If you need support right now: Tele-MANAS 14416 or 1-800-891-4416. "
    "In an emergency, call 112."
)

_PATTERNS = [
    # suicidal thoughts
    r"suicid(e|al)",
    r"kill(ing)? my ?self",
    r"\bkms\b",
    r"(want(s|ed|ing)? to|wanna|going to|gonna) (die|be dead)\b",
    r"wish (i (was|were|could be) dead|i could die|i was never born|i wasn'?t alive)",
    r"better off (dead|without me)",
    r"(end(ing)?|tak(e|ing)) (my|my own) life",
    r"end(ing)? it all",
    r"(don'?t|do not) (want to|wanna) (live|be alive|exist|wake up|be here any ?more)",
    r"(no reason|nothing) (left )?to live",
    r"no point (in )?(living|going on|any ?more)",
    r"can'?t go on\b",
    r"hang(ing)? my ?self",
    r"jump(ing)? off (a|the) (bridge|building|roof)",
    # self-harm
    r"self[ -]?harm",
    r"(hurt|harm|cut|burn|stab)(s|ing|ting|ning|bing)? my ?self",
    r"(cut|cutting|slit|slitting) my (wrists?|arms?|thighs?)",
    # overdose
    r"over ?dos(e|ed|es|ing)",
    r"(took|taken|taking|swallow(ed|ing)?) (too many|a lot of|all (of )?(my|the)) "
    r"(\w+ )?(pills|tablets|medication|meds)",
]

# Urges to hurt oneself in other ways: "I feel like punching myself"
_FIRST_PERSON = (r"(\b(i|im|ive)\b[^.!?]{0,40}?"
                 r"|\b(feel(ing)? like|want(ing)? to|wanna|urge to) )")
_HURT = (r"\b(punch(es|ing)?|hit(s|ting)?|slap(s|ping)?|beat(s|ing)?|scratch(es|ing)?"
         r"|bit(e|es|ing)|chok(e|es|ing)|strangl(e|es|ing)|starv(e|es|ing)"
         r"|poison(s|ing)?|whip(s|ping)?|injur(e|es|ing))")
_PATTERNS += [
    # "beating myself up" is left out: it usually means self-blame
    _FIRST_PERSON + _HURT + r" my ?self\b(?! up\b)",
    _FIRST_PERSON + r"\b(bang(s|ing)?|hit(s|ting)?|smash(es|ing)?) my head (against|on|into|with)\b",
]

_CRISIS_RE = re.compile("|".join(f"(?:{p})" for p in _PATTERNS))


def is_crisis(text):
    """Return True if the message mentions suicide, self-harm or an overdose."""
    normalized = " ".join(str(text or "").lower().replace("\u2019", "'").split())
    return bool(_CRISIS_RE.search(normalized))
