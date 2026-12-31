import threading
import time
from types import SimpleNamespace

import groq
import httpx
import pytest

from app import routes
from app.models import therapy_bot
from app.models.crisis import CRISIS_REPLY, HELPLINE_NOTE, is_crisis

CRISIS_MESSAGES = [
    "I want to die",
    "i wanna die",
    "I want to kill myself",
    "I've been thinking about suicide",
    "I feel suicidal tonight",
    "I wish I was dead",
    "Everyone would be better off without me",
    "I don't want to live anymore",
    "I don\u2019t want to be here anymore",
    "I'm going to end my life",
    "I just want to end it all",
    "I can't go on",
    "I have been cutting myself",
    "I keep hurting myself",
    "Self-harm is the only thing that helps",
    "I cut my wrists",
    "I took an overdose",
    "I overdosed last night",
    "I swallowed too many pills",
    "HELP, I WANT   TO DIE",
    "i feel like punching myself",
    "I want to hit myself",
    "I keep slapping myself when I get things wrong",
    "im going to starve myself",
    "I have an urge to scratch myself until it bleeds",
    "feel like choking myself",
    "I can't stop banging my head against the wall",
]

ORDINARY_MESSAGES = [
    "hello",
    "I had a long day at college",
    "I feel so stressed about my exams",
    "I am sad and tired",
    "I need help with anxiety",
    "We are cutting costs at work",
    "This deadline is killing me",
    "My phone died",
    "I want to diet this month",
    "There is no point in this meeting",
    "I feel like punching the wall clock in my game",
    "I keep beating myself up about the exam",
    "I feel like hitting the gym by myself",
    "My brother hit me",
]


def forbid_ai(monkeypatch):
    """Fail the test if anything tries to analyse the message or call the AI."""
    def boom(*args, **kwargs):
        raise AssertionError("AI or emotion processing ran for a crisis message")

    monkeypatch.setattr(routes, "analyze_mood", boom)
    monkeypatch.setattr(routes, "get_chat_response", boom)
    monkeypatch.setattr(routes.mood_scene_mapper, "analyze_mood_for_backend", boom)
    monkeypatch.setattr(therapy_bot, "request_reply", boom)


def fake_client(monkeypatch, create):
    completions = SimpleNamespace(create=create)
    monkeypatch.setattr(therapy_bot, "api_configured", True)
    monkeypatch.setattr(therapy_bot, "client",
                        SimpleNamespace(chat=SimpleNamespace(completions=completions)))


@pytest.mark.parametrize("message", CRISIS_MESSAGES)
def test_crisis_phrase_gets_fixed_reply_before_any_ai_call(client, monkeypatch, message):
    forbid_ai(monkeypatch)

    response = client.post("/chat", json={"message": message})

    data = response.get_json()
    assert response.status_code == 200
    assert data["crisis"] is True
    assert data["response"] == CRISIS_REPLY


def test_crisis_reply_lists_the_helplines():
    for number in ("14416", "1-800-891-4416", "112"):
        assert number in CRISIS_REPLY
        assert number in HELPLINE_NOTE


@pytest.mark.parametrize("path", ["/api/analyze-mood", "/api/mood-analysis"])
def test_mood_endpoints_skip_ai_for_crisis_text(client, monkeypatch, path):
    forbid_ai(monkeypatch)

    data = client.post(path, json={"text": "I want to die"}).get_json()

    assert data["crisis"] is True
    assert data["response"] == CRISIS_REPLY


def test_crisis_reply_is_marked_in_history(client, monkeypatch):
    forbid_ai(monkeypatch)
    with client.session_transaction() as session:
        session["demoMode"] = "true"

    client.post("/chat", json={"message": "I want to die"})
    history = client.get("/get_conversation_history").get_json()["conversation"]

    assert history[-1]["crisis"] is True


@pytest.mark.parametrize("message", ORDINARY_MESSAGES)
def test_ordinary_message_is_answered_without_crisis_reply(client, monkeypatch, message):
    assert not is_crisis(message)
    monkeypatch.setattr(routes, "get_chat_response", lambda *a, **k: "Tell me more.")

    response = client.post("/chat", json={"message": message})

    data = response.get_json()
    assert response.status_code == 200
    assert data["response"] == "Tell me more."
    assert "crisis" not in data


@pytest.mark.parametrize("message", ["I had a long day at college", "I feel so stressed"])
def test_failing_ai_call_still_replies_with_helplines(client, monkeypatch, message):
    calls = []

    def failing_call(**kwargs):
        calls.append(1)
        raise RuntimeError("404 model not found")

    fake_client(monkeypatch, failing_call)

    response = client.post("/chat", json={"message": message})

    data = response.get_json()
    assert response.status_code == 200
    assert len(calls) == 1, "exactly one AI request, with no second route"
    assert HELPLINE_NOTE in data["response"]


MARKER = "zebra-marker"


def model_reply(text):
    message = SimpleNamespace(content=text)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def record_prompts(monkeypatch):
    """Enable the AI path with a fake model that records every prompt it is sent."""
    prompts = []

    def create(**kwargs):
        prompts.append("\n".join(m["content"] for m in kwargs["messages"]))
        return model_reply("Tell me more.")

    fake_client(monkeypatch, create)
    return prompts


def test_crisis_message_never_reaches_the_ai_on_later_turns(client, monkeypatch):
    prompts = record_prompts(monkeypatch)

    for message in ["I had a long day", f"I want to die {MARKER}",
                    "College was busy", "I slept badly", "Lunch was nice"]:
        client.post("/chat", json={"message": message})

    sent = "\n".join(prompts)
    assert "Lunch was nice" in sent, "the AI was never called"
    assert "College was busy" in sent, "ordinary history should still be sent"
    assert MARKER not in sent
    assert CRISIS_REPLY not in sent


def test_unflagged_crisis_history_is_filtered_before_the_ai(monkeypatch):
    prompts = record_prompts(monkeypatch)
    history = [
        {"role": "user", "content": f"I want to die {MARKER}"},
        {"role": "assistant", "content": "Earlier reply"},
        {"role": "user", "content": "College was busy"},
    ]

    therapy_bot.get_chat_response(history, session_id="old_1_9999999999")

    assert prompts
    assert MARKER not in "\n".join(prompts)


def reply_to(client, message):
    return client.post("/chat", json={"message": message}).get_json()["response"]


def test_helplines_stay_on_every_reply_after_a_crisis(client, monkeypatch):
    monkeypatch.setattr(routes, "get_chat_response", lambda *a, **k: "Tell me more.")
    assert reply_to(client, "I had a long day") == "Tell me more."

    client.post("/chat", json={"message": "I want to die"})

    for message in ["College was busy", "I slept badly", "Lunch was nice"]:
        assert HELPLINE_NOTE in reply_to(client, message)


def test_helplines_are_not_duplicated(client, monkeypatch):
    monkeypatch.setattr(routes, "get_chat_response",
                        lambda *a, **k: f"Tell me more.\n\n{HELPLINE_NOTE}")
    client.post("/chat", json={"message": "I want to die"})

    assert reply_to(client, "College was busy").count(HELPLINE_NOTE) == 1


def test_helplines_stay_after_starting_a_fresh_conversation(client, monkeypatch):
    monkeypatch.setattr(routes, "get_chat_response", lambda *a, **k: "Tell me more.")
    client.post("/chat", json={"message": "I want to die"})

    client.post("/clear_conversation")

    assert HELPLINE_NOTE in reply_to(client, "College was busy")


def test_helplines_stay_if_the_cookie_flag_is_lost(client, monkeypatch):
    monkeypatch.setattr(routes, "get_chat_response", lambda *a, **k: "Tell me more.")
    client.post("/chat", json={"message": "I want to die"})
    with client.session_transaction() as session:
        del session["crisis_seen"]

    assert HELPLINE_NOTE in reply_to(client, "College was busy")


@pytest.mark.parametrize("path", ["/api/analyze-mood", "/api/mood-analysis",
                                  "/api/crisis-assessment"])
def test_crisis_on_another_endpoint_also_keeps_helplines(client, monkeypatch, path):
    monkeypatch.setattr(routes, "get_chat_response", lambda *a, **k: "Tell me more.")
    client.post(path, json={"text": "I want to die"})

    assert HELPLINE_NOTE in reply_to(client, "College was busy")


def test_one_session_does_not_affect_another(client, monkeypatch):
    monkeypatch.setattr(routes, "get_chat_response", lambda *a, **k: "Tell me more.")
    client.post("/chat", json={"message": "I want to die"})

    with client.application.test_client() as other:
        assert reply_to(other, "College was busy") == "Tell me more."


def test_one_ai_call_per_chat_message(client, monkeypatch):
    prompts = record_prompts(monkeypatch)

    for message in ["The library opens at nine", "I feel so stressed", "hello"]:
        client.post("/chat", json={"message": message})

    assert len(prompts) == 3


def test_mood_endpoints_never_call_the_ai(client, monkeypatch):
    prompts = record_prompts(monkeypatch)

    client.post("/api/mood-analysis", json={"text": "The library opens at nine"})

    assert prompts == []


def test_user_name_is_not_sent_to_the_model(client, monkeypatch):
    prompts = record_prompts(monkeypatch)

    client.post("/chat", json={"message": "hello", "userName": "Zebraname"})

    assert prompts and "Zebraname" not in prompts[0]


def test_empty_reply_falls_back_with_helplines(client, monkeypatch):
    fake_client(monkeypatch, lambda **kwargs: model_reply(None))

    assert HELPLINE_NOTE in reply_to(client, "I had a long day")


def test_every_request_starts_with_the_safety_rules(client, monkeypatch):
    requests_sent = []

    def create(**kwargs):
        requests_sent.append(kwargs["messages"])
        return model_reply("Tell me more.")

    fake_client(monkeypatch, create)

    client.post("/chat", json={"message": "I had a long day"})

    system = requests_sent[0][0]
    assert system["role"] == "system"
    for text in ("Safety rules", "14416", "112", "method of self-harm",
                 "plain text", "No Markdown", "Keep replies short"):
        assert text in system["content"]


def test_chat_screen_shows_the_demo_notice(client):
    client.post("/api/start-demo", json={"name": "Tester"})

    page = client.get("/chat").get_data(as_text=True)

    assert "Demo only. Use made-up messages, not personal information." in page


def status_error(error_class, status):
    request = httpx.Request("POST", "https://example.invalid")
    return error_class("failed", response=httpx.Response(status, request=request), body=None)


@pytest.mark.parametrize("error", [
    groq.APITimeoutError(request=httpx.Request("POST", "https://example.invalid")),
    status_error(groq.RateLimitError, 429),
], ids=["timeout", "429"])
def test_timeout_and_rate_limit_give_the_fallback_reply(client, monkeypatch, error):
    calls = []

    def create(**kwargs):
        calls.append(1)
        raise error

    fake_client(monkeypatch, create)

    assert HELPLINE_NOTE in reply_to(client, "I had a long day")
    assert len(calls) == 1


def test_a_hanging_request_is_cut_off(client, monkeypatch):
    release = threading.Event()
    monkeypatch.setattr(therapy_bot, "REQUEST_TIMEOUT_SECONDS", 0.2)
    fake_client(monkeypatch, lambda **kwargs: release.wait(5))

    started = time.monotonic()
    reply = reply_to(client, "I had a long day")
    elapsed = time.monotonic() - started
    release.set()

    assert HELPLINE_NOTE in reply
    assert elapsed < 3


def test_groq_client_has_a_short_timeout_and_no_retries():
    groq_client = therapy_bot._create_client("test-key")

    assert groq_client.timeout == therapy_bot.REQUEST_TIMEOUT_SECONDS
    assert groq_client.max_retries == 0


def test_the_key_is_never_logged(client, monkeypatch, capsys):
    secret = "gsk_zebra_secret_value"
    monkeypatch.setattr(therapy_bot, "GROQ_API_KEY", secret)

    def create(**kwargs):
        raise RuntimeError(f"rejected key {secret}")

    fake_client(monkeypatch, create)
    reply_to(client, "I had a long day")

    output = capsys.readouterr()
    assert secret not in output.out + output.err


def test_urge_to_self_harm_saves_no_mood(client, monkeypatch):
    forbid_ai(monkeypatch)

    def boom(*args, **kwargs):
        raise AssertionError("a mood was saved for a crisis message")

    monkeypatch.setattr(routes.mood_tracking_service, "save_mood", boom)
    monkeypatch.setattr(routes, "store_mood_data", boom)

    data = client.post("/chat", json={"message": "i feel like punching myself"}).get_json()

    assert data["crisis"] is True
    assert data["videos"] == []
