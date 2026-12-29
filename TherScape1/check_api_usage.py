#!/usr/bin/env python3
"""Check that the Groq API key and model work. Makes one real API call."""
from app.models import therapy_bot

if not therapy_bot.api_configured:
    raise SystemExit("GROQ_API_KEY is not set in your .env file")

print(f"Model: {therapy_bot.MODEL_NAME}")
try:
    reply = therapy_bot.request_reply(
        [{"role": "user", "content": "Say hello in one short sentence."}])
    print(f"Reply: {reply or '(empty)'}")
except Exception as e:
    raise SystemExit(f"Request failed: {type(e).__name__} {getattr(e, 'status_code', '')}")

print("Usage and limits: https://console.groq.com/settings/limits")
