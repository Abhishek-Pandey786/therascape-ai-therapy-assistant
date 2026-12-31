"""Video requests from the user, and what a reply may say about videos.

The model only writes text; the app decides whether video cards are attached.
These rules stop a reply from contradicting that decision.
"""
import re

_REQUEST = re.compile(
    r"\b(show|send|share|give|recommend|suggest|want|need|get|find|see|watch|any|some|more"
    r"|another|other|different|have|got)\b[^.!?]{0,30}\bvideos?\b"
    r"|\bvideos?\b[^.!?]{0,15}\b(please|pls)\b"
    r"|\bvideos?\b[^.!?]{0,30}\?"
    r"|^\W*videos?\W*$")
_DECLINED = re.compile(r"\b(no|not|don'?t|stop|without)\b[^.!?]{0,20}\bvideos?\b")

# "I can't recommend videos"
_REFUSAL = re.compile(
    r"\b(can'?t|cannot|can not|not able|unable|don'?t have|not possible)\b.*\b(videos?|links?)\b")
# "Here are some videos below"
_POINTS_AT_CARDS = re.compile(
    r"\bvideos?\b.*\bbelow\b|\bbelow\b.*\bvideos?\b|\bhere(?: is|'s| are)\b.*\b(videos?|below)\b")


def _plain(text):
    return str(text or '').lower().replace('\u2019', "'")


def declines_videos(text):
    return bool(_DECLINED.search(_plain(text)))


def wants_videos(text):
    return bool(_REQUEST.search(_plain(text))) and not declines_videos(text)


def match_reply_to_cards(reply, cards_attached):
    """Drop sentences that are wrong about whether video cards are attached."""
    wrong = _REFUSAL if cards_attached else _POINTS_AT_CARDS
    parts = re.split(r"((?<=[.!?])\s+)", reply)  # sentence, gap, sentence, ...
    kept = [(sentence, gap) for sentence, gap in zip(parts[::2], parts[1::2] + [''])
            if not wrong.search(_plain(sentence))]
    if len(kept) == len(parts[::2]):
        return reply
    text = ''.join(sentence + gap for sentence, gap in kept).strip()
    if cards_attached:
        return text if 'below' in _plain(text) else f"{text} I've put some videos below.".strip()
    return text or "I'm here to listen. What would you like to talk about?"
