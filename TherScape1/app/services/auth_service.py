"""Register and login through the Java backend."""
import requests
from flask import session

from app.services.backend import api_url

TIMEOUT_SECONDS = 10
UNAVAILABLE = 'The account service is not available. Please try again later.'


class AuthService:
    def register_user(self, email, password, full_name):
        response = self._post('/api/auth/register',
                              {'email': email, 'password': password, 'fullName': full_name})
        if response is not None and response.status_code == 201:
            return {'success': True, 'message': 'Registration successful'}
        return self._failure(response, {
            400: 'Enter a valid email, a name, and a password of 8 to 72 characters.',
            409: 'That email is already registered.',
        })

    def login_user(self, email, password):
        """On success the token stays in the Flask session; the browser code never reads it."""
        response = self._post('/api/auth/login', {'email': email, 'password': password})
        if response is not None and response.status_code == 200:
            data = response.json()
            session['jwt_token'] = data['token']
            return {'success': True, 'user': data['user'], 'message': 'Login successful'}
        return self._failure(response, {
            400: 'Wrong email or password.',
            401: 'Wrong email or password.',
            429: 'Too many attempts. Try again in 15 minutes.',
        })

    def logout_user(self):
        session.clear()
        session.permanent = False

    def _post(self, path, body):
        try:
            return requests.post(api_url(path), json=body, timeout=TIMEOUT_SECONDS)
        except requests.RequestException as error:
            print(f"Backend request failed: {type(error).__name__}")
            return None

    def _failure(self, response, messages):
        status = response.status_code if response is not None else 503
        return {'success': False, 'status': status, 'message': messages.get(status, UNAVAILABLE)}


auth_service = AuthService()
