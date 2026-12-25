#!/usr/bin/env python3
"""Check that the Gemini API key and model work. Makes one real API call."""
from app.models import therapy_bot

if not therapy_bot.api_configured:
    raise SystemExit("GOOGLE_API_KEY is not set in your .env file")

print(f"Model: {therapy_bot.MODEL_NAME}")
try:
    reply = therapy_bot.generate_text("Say hello in one short sentence.", 0.7,
                                      therapy_bot._safety("BLOCK_ONLY_HIGH"))
    print(f"Reply: {reply or '(empty)'}")
except Exception as e:
    raise SystemExit(f"Request failed: {e}")

print("Usage and limits: https://aistudio.google.com/")
