"""Serve the built React app (frontend/dist) at /app/, on the same origin as the API."""
from pathlib import Path

from flask import Blueprint, abort, current_app, send_from_directory

frontend = Blueprint('frontend', __name__)

BUILD_DIR = Path(__file__).resolve().parents[1] / 'frontend' / 'dist'
NOT_BUILT = 'The new interface is not built. Run "npm ci" and "npm run build" in TherScape1/frontend.'


@frontend.route('/app/')
@frontend.route('/app/<path:path>')
def serve(path=''):
    build = Path(current_app.config.get('FRONTEND_DIST', BUILD_DIR))
    if not (build / 'index.html').is_file():
        return NOT_BUILT, 503, {'Content-Type': 'text/plain; charset=utf-8'}

    if path and (build / path).is_file():
        return send_from_directory(build, path)
    # A missing script, style or sound is an error; any other address is a page of the app
    if path.startswith(('assets/', 'sounds/')):
        abort(404)
    response = send_from_directory(build, 'index.html')
    # Always recheck, so a new build is picked up
    response.headers['Cache-Control'] = 'no-cache'
    return response
