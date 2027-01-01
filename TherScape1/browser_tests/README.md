# Browser flows

Register, log in, demo, chat, crisis, videos, mood, Calm Zone, Help and log
out, at a phone's width and a desktop's, with [axe](https://github.com/dequelabs/axe-core)
run on each screen.

They start the app themselves, with a stand-in for the Java backend and a
canned reply instead of the AI: no Groq key, database or internet is used.

```
cd TherScape1/frontend && npm ci && npm run build
cd .. && python -m pip install -r requirements-dev.txt
python -m pytest browser_tests
```

They use Microsoft Edge. Set `BROWSER_CHANNEL=chromium` to use Playwright's own
browser after `python -m playwright install chromium`.
