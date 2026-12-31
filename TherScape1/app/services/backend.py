"""Where the Java backend is."""
import os


def api_url(path):
    base = os.getenv('JAVA_BACKEND_URL') or 'http://127.0.0.1:8080'
    # The backend listens on IPv4 only; "localhost" tries IPv6 first on Windows
    return base.replace('//localhost', '//127.0.0.1').rstrip('/') + path
