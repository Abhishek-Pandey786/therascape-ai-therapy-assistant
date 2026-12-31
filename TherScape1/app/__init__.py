from flask import Flask
from flask_cors import CORS
import os

# Values that have appeared in this public repository
PUBLIC_KEYS = {
    'your-secret-key-change-this',
    'default-secret-key-for-development',
    'therscape-secret-key-change-this-in-production',
}

def create_app():
    app = Flask(__name__)
    
    # Load configuration
    from config import config
    config_name = os.environ.get('FLASK_ENV', 'development')
    app.config.from_object(config.get(config_name, config['default']))
    
    # Enable CORS for microservices communication
    CORS(app, origins=app.config['CORS_ORIGINS'])
    
    # A known key would let anyone forge a session, so refuse to start without one
    if not app.config['SECRET_KEY'] or app.config['SECRET_KEY'] in PUBLIC_KEYS:
        raise RuntimeError('Set SECRET_KEY in TherScape1/.env to a long random value')
    
    # Set secret key for sessions
    app.secret_key = app.config['SECRET_KEY']
    
    # Register blueprints
    from app.routes import main
    app.register_blueprint(main)
    
    return app 