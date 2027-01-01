"""Serve the built React app (frontend/dist) at /, on the same origin as the API,
and send the addresses of the earlier pages to their screens in it."""
from pathlib import Path
from urllib.parse import quote

from flask import Blueprint, abort, current_app, jsonify, redirect, request, send_from_directory
from werkzeug.routing import BaseConverter

from app.models.crisis import HELPLINE_NOTE

frontend = Blueprint('frontend', __name__)

BUILD_DIR = Path(__file__).resolve().parents[1] / 'frontend' / 'dist'
NOT_BUILT = ('The interface is not built. Run "npm ci" and "npm run build" in TherScape1/frontend.'
             f'\n\n{HELPLINE_NOTE}')

# /demo and /chat are addresses in the app too, so they need no redirect
MOVED = {
    '/auth': '/login',
    '/auth/<mode>': '/login',
    '/auth/register': '/register',
    '/coping-strategies': '/calm/coping',
    '/breathing-exercises': '/calm/breathing',
    '/mindfulness': '/calm/mindfulness',
    '/crisis': '/help',
    '/dashboard': '/mood',
}


class NotApi(BaseConverter):
    """Any path outside /api/, so that an unknown API address stays a 404."""
    regex = r'(?!api(?:/|$)).*'
    part_isolating = False


# Before the routes below, which use it
frontend.record_once(lambda state: state.app.url_map.converters.update(not_api=NotApi))

for old, new in MOVED.items():
    frontend.add_url_rule(old, f'moved {old}', lambda new=new, **_: redirect(new))


# The app was at /app/ while it was being built
@frontend.route('/app', strict_slashes=False)
@frontend.route('/app/<path:path>')
def moved_to_root(path=''):
    # Quoted and without leading slashes, so it cannot point at another site
    target = '/' + quote(path.lstrip('/\\'))
    query = request.query_string.decode('latin-1')
    return redirect(f'{target}?{query}' if query else target)


@frontend.route('/', defaults={'path': ''})
@frontend.route('/<not_api:path>')
def serve(path):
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


@frontend.app_errorhandler(404)
def not_found(error):
    if request.path == '/api' or request.path.startswith('/api/'):
        return jsonify({'success': False, 'message': 'Not found'}), 404
    return error
