from pathlib import Path
from datetime import timedelta
import os
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get('SECRET_KEY', 'django-insecure-change-me')
DEBUG      = os.environ.get('DEBUG', 'True') == 'True'

ALLOWED_HOSTS = os.environ.get('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    'api',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF     = 'backend.urls'
WSGI_APPLICATION = 'backend.wsgi.application'

TEMPLATES = [{
    'BACKEND': 'django.template.backends.django.DjangoTemplates',
    'DIRS': [],
    'APP_DIRS': True,
    'OPTIONS': {'context_processors': [
        'django.template.context_processors.debug',
        'django.template.context_processors.request',
        'django.contrib.auth.context_processors.auth',
        'django.contrib.messages.context_processors.messages',
    ]},
}]

# Database — PostgreSQL in production, SQLite locally
import dj_database_url
DATABASE_URL = os.environ.get('DATABASE_URL', '')
if DATABASE_URL:
    DATABASES = {'default': dj_database_url.config(default=DATABASE_URL, conn_max_age=600)}
else:
    DATABASES = {'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
        'OPTIONS': {
            # Wait up to 20s for a lock to clear instead of failing immediately.
            'timeout': 20,
            # WAL lets reads and writes happen concurrently; far fewer locks.
            'init_command': 'PRAGMA journal_mode=WAL; PRAGMA busy_timeout=20000;',
        },
    }}

STATIC_URL  = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
]

LANGUAGE_CODE      = 'en-us'
TIME_ZONE          = 'UTC'
USE_I18N           = True
USE_TZ             = True
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    # Throttle rates by scope. Only the AI chat endpoint opts in (see
    # api/ai/throttles.py); everything else is unthrottled.
    'DEFAULT_THROTTLE_RATES': {
        'ai_chat': os.environ.get('AI_CHAT_RATE', '20/min'),
    },
}

# Cache — used by the daily AI insight (per user/day) and by DRF throttling.
# LocMemCache is per-process; for multi-worker production use a shared backend
# (Redis / Memcached / database cache) so the insight cache and rate limits are
# consistent across workers.
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'LOCATION': 'deepwork-ai',
    },
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME':  timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS':  True,
    'AUTH_HEADER_TYPES':      ('Bearer',),
}

_cors = os.environ.get(
    'CORS_ALLOWED_ORIGINS',
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001',
)
CORS_ALLOWED_ORIGINS   = [o.strip() for o in _cors.split(',') if o.strip()]
CORS_ALLOW_CREDENTIALS = True

# AI providers (Phase 3)
# The coaching agent (api/ai) runs on Anthropic Claude or OpenAI. Keys are loaded
# from the environment / a .env file via python-dotenv (see load_dotenv() above).
# AI_PROVIDER picks which family to prefer ('claude' or 'openai'); when the
# selected provider has no key the agent falls back to the other configured one,
# and finally to an offline stub provider so the endpoint still works in local
# dev without credentials.
AI_PROVIDER       = os.environ.get('AI_PROVIDER', 'claude')
ANTHROPIC_API_KEY = os.environ.get('ANTHROPIC_API_KEY', '')
ANTHROPIC_MODEL   = os.environ.get('ANTHROPIC_MODEL', 'claude-3-5-sonnet-latest')

# OpenAI / ChatGPT models — https://platform.openai.com/api-keys
# NOTE: a ChatGPT Plus/Pro subscription does NOT include API access; the API is
# billed separately. OPENAI_BASE_URL optionally points at any OpenAI-compatible
# server (Azure, OpenRouter, LM Studio, Ollama's /v1 shim).
OPENAI_API_KEY    = os.environ.get('OPENAI_API_KEY', '')
OPENAI_MODEL      = os.environ.get('OPENAI_MODEL', 'gpt-5.6-terra')
OPENAI_BASE_URL   = os.environ.get('OPENAI_BASE_URL', '')

GEMINI_API_KEY    = os.environ.get('GEMINI_API_KEY', '')
OLLAMA_BASE_URL   = os.environ.get('OLLAMA_BASE_URL', 'http://localhost:11434')