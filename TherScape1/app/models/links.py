"""Remove web addresses from AI replies; the model tends to invent them."""
import re

_END = r"[^\s<>()\[\]\"']"
_URL = (r"(?:(?:https?://|www\.)" + _END + r"+"
        # youtube.com, example.org/page, youtu.be/abc
        r"|\b(?:[a-z0-9-]+\.)+(?:com|org|net|edu|gov|io|tv|co\.in|co\.uk|org\.in|gov\.in)\b(?:/" + _END + r"*)?"
        r"|\b(?:[a-z0-9-]+\.)+[a-z]{2,}/" + _END + r"*)")
_MARKDOWN_LINK = re.compile(r"\[([^\]]*)\]\(\s*" + _URL + r"\s*\)", re.IGNORECASE)
_BRACKETED = re.compile(r"[ \t]*[(<\[]\s*" + _URL + r"\s*[)>\]]", re.IGNORECASE)
_BARE = re.compile(_URL, re.IGNORECASE)


def _drop(match):
    # Keep the full stop or comma that ended the sentence
    url = match.group(0)
    return url[len(url.rstrip('.,;:!?')):]


def strip_links(text):
    if not _BARE.search(text):
        return text
    text = _MARKDOWN_LINK.sub(lambda m: _BARE.sub('', m.group(1)), text)
    text = _BRACKETED.sub('', text)
    text = _BARE.sub(_drop, text)
    text = re.sub(r"[ \t]+([.,;!?])", r"\1", text)
    text = re.sub(r":(?=[.!?])|:[ \t]*$", ".", text, flags=re.MULTILINE)
    text = re.sub(r"(?<!\.)\.\.(?!\.)", ".", text)
    return re.sub(r"[ \t]{2,}", " ", text).strip()
