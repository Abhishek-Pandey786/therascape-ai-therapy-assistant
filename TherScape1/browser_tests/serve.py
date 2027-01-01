"""The app for the browser flows: real Flask and the built React app, with a
stand-in for the Java backend and a canned AI reply. No Groq key is set, so
nothing here can reach Groq or the database.

Usage: python serve.py PORT. It stops when its standard input closes, so that
it cannot outlive the test run that started it: on Windows a virtual
environment's python.exe is a launcher, and stopping that leaves this running.
"""
import json
import os
import sys
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPLY = 'That sounds like a lot to carry. What has been on your mind most today?'


class FakeBackend(BaseHTTPRequestHandler):
    """Just the account and mood calls Flask makes, kept in memory."""
    accounts = {}  # email -> (password, name)
    moods = []

    def send(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if self.path == '/api/auth/register':
            if body['email'] in self.accounts:
                return self.send(409, {})
            self.accounts[body['email']] = (body['password'], body['fullName'])
            return self.send(201, {})
        if self.path == '/api/auth/login':
            password, name = self.accounts.get(body['email'], (None, None))
            if password != body['password']:
                return self.send(401, {})
            user = {'id': f"u{list(self.accounts).index(body['email'])}", 'email': body['email'], 'fullName': name}
            return self.send(200, {'token': 'test-token', 'user': user})
        self.moods.insert(0, {**body, 'createdAt': datetime.now(timezone.utc).isoformat()})
        self.send(201, {})

    def do_GET(self):
        self.send(200, self.moods)

    def log_message(self, *args):
        pass


def stop_with_parent():
    sys.stdin.read()
    os._exit(0)


if __name__ == '__main__':
    backend = ThreadingHTTPServer(('127.0.0.1', 0), FakeBackend)
    threading.Thread(target=backend.serve_forever, daemon=True).start()
    # Set before the app is imported; load_dotenv() does not override existing values
    os.environ['GROQ_API_KEY'] = ''
    os.environ['SECRET_KEY'] = 'browser-tests-only-session-key'
    os.environ['JAVA_BACKEND_URL'] = f'http://127.0.0.1:{backend.server_port}'
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from app import create_app, routes

    routes.get_chat_response = lambda messages, **kwargs: REPLY
    app = create_app()
    # Only now: on Windows, a read of stdin that is waiting can stall the imports above
    threading.Thread(target=stop_with_parent, daemon=True).start()
    # Not debug mode: its reloader would run the server as a second process
    app.run(host='127.0.0.1', port=int(sys.argv[1]), threaded=True, debug=False)
