"""Keep the tests offline: no real API key, no Groq calls, no network."""
import os
import socket

# Set before the app is imported; load_dotenv() does not override existing values
os.environ["GROQ_API_KEY"] = ""
os.environ["JAVA_BACKEND_URL"] = "http://127.0.0.1:9"
os.environ["SECRET_KEY"] = "test-only-session-key"

import pytest


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def refuse(*args, **kwargs):
        raise OSError("network is disabled in tests")

    monkeypatch.setattr(socket.socket, "connect", refuse)


@pytest.fixture
def client():
    from app import create_app

    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client
