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

_CRISIS_RE = re.compile("|".join(f"(?:{p})" for p in _PATTERNS))


def is_crisis(text):
    """Return True if the message mentions suicide, self-harm or an overdose."""
    normalized = " ".join(str(text or "").lower().replace("\u2019", "'").split())
    return bool(_CRISIS_RE.search(normalized))
