"""Mood history for logged-in users. Only labels are sent, never what the user wrote."""
from collections import Counter
from datetime import datetime, timedelta, timezone

import requests
from flask import session

from app.services.backend import api_url

# Short, so a slow backend cannot hold up a chat reply
CHAT_BACKEND_TIMEOUT = 2
HISTORY_TIMEOUT = 5
MOODS = {'happy', 'sad', 'anxious', 'angry', 'stressed', 'depressed',
         'neutral', 'frustrated', 'lonely', 'overwhelmed'}


def _when(entry):
    return datetime.fromisoformat(entry['createdAt'].replace('Z', '+00:00'))


def _average(entries):
    values = [entry['intensity'] for entry in entries if entry.get('intensity') is not None]
    return round(sum(values) / len(values), 1) if values else 'N/A'


class HistoryUnavailable(Exception):
    """The saved moods could not be read. The message is shown to the user."""


class MoodTrackingService:
    def can_save(self):
        """Only real accounts. Demo sessions are never saved."""
        return bool(session.get('jwt_token')) and session.get('demoMode') != 'true'

    def save_mood(self, mood, source, intensity=None):
        if not self.can_save():
            return False
        label = str(mood).lower()
        body = {'mood': label if label in MOODS else 'neutral', 'source': source}
        if intensity is not None:
            body['intensity'] = intensity
        try:
            response = requests.post(api_url('/api/moods'), json=body, headers=self._headers(),
                                     timeout=CHAT_BACKEND_TIMEOUT)
            return response.status_code == 201
        except requests.RequestException as error:
            print(f"Mood not saved: {type(error).__name__}")
            return False

    def get_user_mood_history(self, limit=30):
        """Newest first. Empty for demo users and when the backend is unavailable."""
        try:
            return self.load_history(limit)
        except HistoryUnavailable:
            return []

    def load_history(self, limit=30):
        """Like get_user_mood_history, but says so when it cannot be read."""
        if not self.can_save():
            return []
        try:
            response = requests.get(api_url('/api/moods'), params={'limit': limit},
                                    headers=self._headers(), timeout=HISTORY_TIMEOUT)
        except requests.RequestException as error:
            print(f"Mood history not loaded: {type(error).__name__}")
            raise HistoryUnavailable('Your saved moods could not be loaded. Please try again.') from None
        if response.status_code == 401:
            raise HistoryUnavailable('Your login has expired. Log out and log in again to see your saved moods.')
        if response.status_code != 200:
            raise HistoryUnavailable('Your saved moods could not be loaded. Please try again.')
        return response.json()

    def get_user_mood_trends(self, history):
        if not history:
            return {}
        week_ago = datetime.now(timezone.utc) - timedelta(days=7)
        counts = Counter(entry['mood'] for entry in history)
        return {
            'averageIntensity': _average(history),
            'weeklyAverage': _average([e for e in history if _when(e) >= week_ago]),
            'mostCommonMood': counts.most_common(1)[0][0],
            'moodDistribution': dict(counts),
        }

    def format_mood_history_for_chart(self, history):
        rated = [entry for entry in history if entry.get('intensity') is not None]
        latest = list(reversed(rated[:7]))
        return {
            'labels': [_when(entry).strftime('%m/%d') for entry in latest],
            'datasets': [{
                'label': 'Mood Intensity',
                'data': [entry['intensity'] for entry in latest],
                'borderColor': 'rgb(75, 192, 192)',
                'backgroundColor': 'rgba(75, 192, 192, 0.2)',
                'tension': 0.1
            }]
        }

    def detect_concerning_patterns(self, history, trends):
        concerns = []
        recent = history[:5]
        low = [e for e in recent if e.get('intensity') is not None and e['intensity'] <= 3]
        if len(low) >= 3:
            concerns.append("Consistently low mood detected in recent entries")
        average = trends.get('averageIntensity')
        if isinstance(average, (int, float)) and average < 4:
            concerns.append("Below-average mood intensity over time")
        return concerns

    def _headers(self):
        return {'Authorization': f"Bearer {session['jwt_token']}"}


mood_tracking_service = MoodTrackingService()
