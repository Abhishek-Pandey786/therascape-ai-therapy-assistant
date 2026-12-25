from types import SimpleNamespace

import httpx2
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
]


def forbid_ai(monkeypatch):
    """Fail the test if anything tries to analyse the message or call the AI."""
    def boom(*args, **kwargs):
        raise AssertionError("AI or emotion processing ran for a crisis message")

    monkeypatch.setattr(routes, "analyze_mood", boom)
    monkeypatch.setattr(routes, "get_chat_response", boom)
    monkeypatch.setattr(routes.mood_scene_mapper, "analyze_mood_for_backend", boom)
    monkeypatch.setattr(therapy_bot, "generate_text", boom)


def fake_client(monkeypatch, generate_content):
    models = SimpleNamespace(generate_content=generate_content)
    monkeypatch.setattr(therapy_bot, "client", SimpleNamespace(models=models))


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

    monkeypatch.setattr(therapy_bot, "GOOGLE_API_KEY", "test-key")
    monkeypatch.setattr(therapy_bot, "api_configured", True)
    monkeypatch.setattr(therapy_bot, "model", None)
    fake_client(monkeypatch, failing_call)

    response = client.post("/chat", json={"message": message})

    data = response.get_json()
    assert response.status_code == 200
    assert calls, "the AI call was never attempted"
    assert HELPLINE_NOTE in data["response"]


MARKER = "zebra-marker"


def record_prompts(monkeypatch):
    """Enable the AI path with a fake model that records every prompt it is sent."""
    prompts = []

    def generate_content(**kwargs):
        prompts.append(kwargs["contents"])
        return SimpleNamespace(text="Tell me more.")

    monkeypatch.setattr(therapy_bot, "GOOGLE_API_KEY", "test-key")
    monkeypatch.setattr(therapy_bot, "api_configured", True)
    fake_client(monkeypatch, generate_content)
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


def dangerous_threshold(settings):
    return {s.category.value: s.threshold.value
            for s in settings}["HARM_CATEGORY_DANGEROUS_CONTENT"]


def test_every_direct_call_blocks_dangerous_content_at_medium(client, monkeypatch):
    configs = []

    def generate_content(**kwargs):
        configs.append(kwargs["config"])
        return SimpleNamespace(text="Tell me more.")

    monkeypatch.setattr(therapy_bot, "GOOGLE_API_KEY", "test-key")
    monkeypatch.setattr(therapy_bot, "api_configured", True)
    fake_client(monkeypatch, generate_content)

    client.post("/chat", json={"message": "I had a long day"})

    assert len(configs) >= 2, "expected the mood call and the reply call"
    for config in configs:
        assert dangerous_threshold(config.safety_settings) == "BLOCK_MEDIUM_AND_ABOVE"


def test_langchain_route_has_the_same_filter():
    settings = therapy_bot._langchain_model("test-key").safety_settings
    thresholds = {c.value: t.value for c, t in settings.items()}

    assert thresholds["HARM_CATEGORY_DANGEROUS_CONTENT"] == "BLOCK_MEDIUM_AND_ABOVE"


def test_blocked_reply_falls_back_with_helplines(client, monkeypatch):
    monkeypatch.setattr(therapy_bot, "GOOGLE_API_KEY", "test-key")
    monkeypatch.setattr(therapy_bot, "api_configured", True)
    fake_client(monkeypatch, lambda **kwargs: SimpleNamespace(text=None))

    assert HELPLINE_NOTE in reply_to(client, "I had a long day")


def test_timeout_gives_the_fallback_reply_without_trying_again(monkeypatch):
    calls = []

    def time_out(**kwargs):
        calls.append(1)
        raise httpx2.ReadTimeout("timed out")

    class UnusedModel:
        def __getattr__(self, name):
            raise AssertionError("the LangChain route ran after a timeout")

    monkeypatch.setattr(therapy_bot, "GOOGLE_API_KEY", "test-key")
    monkeypatch.setattr(therapy_bot, "api_configured", True)
    monkeypatch.setattr(therapy_bot, "model", UnusedModel())
    fake_client(monkeypatch, time_out)

    reply = therapy_bot.get_chat_response(
        [{"role": "user", "content": "I had a long day"}], session_id="t_1_9999999999")

    assert HELPLINE_NOTE in reply
    assert len(calls) == 1


def test_clients_have_a_timeout_and_no_retries():
    options = therapy_bot._create_client("test-key")._api_client._http_options
    langchain_model = therapy_bot._langchain_model("test-key")

    assert options.timeout == therapy_bot.REQUEST_TIMEOUT_SECONDS * 1000
    assert options.retry_options.attempts == 1
    assert langchain_model.timeout == therapy_bot.REQUEST_TIMEOUT_SECONDS
    assert langchain_model.max_retries == 1
