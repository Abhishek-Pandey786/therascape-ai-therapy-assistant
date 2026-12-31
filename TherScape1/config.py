# Configuration for integrating with Java Spring Boot backend
import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # Flask configuration
    # Signs the session cookie. There is no default: see app/__init__.py
    SECRET_KEY = os.environ.get('SECRET_KEY')
    
    # Java Backend configuration
    JAVA_BACKEND_URL = os.environ.get('JAVA_BACKEND_URL', 'http://127.0.0.1:8080')
    JAVA_BACKEND_TIMEOUT = int(os.environ.get('JAVA_BACKEND_TIMEOUT', '10'))
    
    # Groq API
    GROQ_API_KEY = os.environ.get('GROQ_API_KEY')
    
    # Session configuration
    # No CORS: the pages and the API share one origin. Lax keeps the cookie off cross-site posts.
    SESSION_COOKIE_SAMESITE = 'Lax'
    SESSION_TYPE = 'filesystem'
    PERMANENT_SESSION_LIFETIME = 3600  # 1 hour
    
    # Feature flags
    ENABLE_JAVA_BACKEND = os.environ.get('ENABLE_JAVA_BACKEND', 'true').lower() == 'true'
    ENABLE_VIDEO_RECOMMENDATIONS = os.environ.get('ENABLE_VIDEO_RECOMMENDATIONS', 'true').lower() == 'true'
    ENABLE_USER_AUTHENTICATION = os.environ.get('ENABLE_USER_AUTHENTICATION', 'true').lower() == 'true'

class DevelopmentConfig(Config):
    DEBUG = True

class ProductionConfig(Config):
    DEBUG = False
    JAVA_BACKEND_URL = os.environ.get('JAVA_BACKEND_URL', 'https://your-java-backend-url.com')

config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'default': DevelopmentConfig
}
