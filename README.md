# TheraScape

A demo mental health chat assistant: a Flask web app, a small Spring Boot backend for accounts and mood history, and MongoDB.

**This is a demo, not a medical service.** Use made-up messages, not personal information. In an emergency in India call 112, or Tele-MANAS on 14416 or 1-800-891-4416.

```mermaid
graph LR
    Browser --> Flask[Flask app :5000]
    Flask -->|chat| Groq[Groq API]
    Flask -->|JWT| API[Spring Boot :8080]
    API --> Mongo[(MongoDB in Docker)]
```

The browser only talks to Flask.

## What it does

- Chat with a Groq-hosted model, with a built-in reply when the model is unavailable
- Keyword crisis detection (English only) that shows helpline numbers before any AI call
- Keyword-based mood labels
- A short, fixed list of suggested videos
- Accounts, and a mood history that only its owner can read
- A demo mode that saves nothing

## Run it on Windows

You need Python 3.12, [Temurin Java 25](https://adoptium.net/), Docker Desktop (running) and a [Groq API key](https://console.groq.com/keys).

### 1. Create the two `.env` files (once)

```powershell
Copy-Item .env.example .env                        # database and token secrets
Copy-Item TherScape1\.env.example TherScape1\.env  # web app settings
```

Fill in:

| File | Name | Value |
|---|---|---|
| `.env` | `MONGO_PASSWORD` | letters and digits only |
| `.env` | `JWT_SECRET` | at least 32 letters and digits |
| `TherScape1\.env` | `SECRET_KEY` | another long random value |
| `TherScape1\.env` | `GROQ_API_KEY` | your Groq key |

This prints a random value you can paste in:

```powershell
-join ((1..48) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
```

MongoDB keeps the user and password from its first start. To change them later, run `docker compose down -v`, which **deletes the stored data**.

### 2. Database

```powershell
docker compose up -d --wait
```

### 3. Backend (new terminal)

```powershell
$env:JAVA_HOME = (Get-ChildItem "C:\Program Files\Eclipse Adoptium\jdk-25*" | Select-Object -Last 1).FullName
cd therascape-backend
.\mvnw.cmd spring-boot:run
```

It reads `..\.env`, so start it from this folder.

### 4. Web app (another terminal)

```powershell
cd TherScape1
python -m venv venv          # first time only
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```

Open <http://127.0.0.1:5000>. The mood dashboard for a logged-in user is at <http://127.0.0.1:5000/dashboard>.

To stop: press Ctrl+C in both terminals, then `docker compose down` (your data is kept).

## New front end (in progress)

A React + TypeScript version is being built in `TherScape1/frontend` and is served at http://127.0.0.1:5000/app/. The current pages stay in use until it is complete. It needs Node.js 22.22.2 or later.

```powershell
cd TherScape1\frontend
npm ci
npm run build   # type check, then build into dist/
npm test
```

For live reloading run `npm run dev` with Flask running, and open the address it prints.

Voice chat (hold to record, replies read aloud) uses the browser's own speech features. It was checked in Microsoft Edge with stand-ins for the microphone and speech, and needs a browser with speech recognition, such as Chrome or Edge.

## Tests

```powershell
# Web app: offline, no Groq calls and no backend needed
# The chat page tests use Microsoft Edge, or run: playwright install chromium
cd TherScape1
pip install -r requirements-dev.txt
python -m pytest

# Backend: needs Docker running and JAVA_HOME set as above
cd therascape-backend
.\mvnw.cmd test
```

## Backend API

| Method and path | Body or query | Result |
|---|---|---|
| `POST /api/auth/register` | `email`, `password` (8 to 72), `fullName` | 201, or 409 if the email is taken |
| `POST /api/auth/login` | `email`, `password` | token and user; 401, or 429 after too many failures |
| `POST /api/moods` (token) | `mood`, `source` (`chat` or `check_in`), optional `intensity` 1 to 10 | 201 |
| `GET /api/moods?limit=30` (token) | `limit` 1 to 100 | your entries, newest first |

## Stored data

| Collection | Fields |
|---|---|
| `users` | email (unique), password hash (BCrypt), full name, created time |
| `mood_entries` | user id, mood, intensity, source, created time |

No message text is stored in the database. Demo sessions and crisis messages create no mood entry.

## Security

- Passwords are hashed with BCrypt. Tokens are HS256 JWTs that expire after 8 hours.
- The backend takes the user id from the token only, so one user cannot name another.
- Five failed logins for an email in 15 minutes return 429.
- The backend and database listen on `127.0.0.1` only, and no website may call the backend from a browser.
- Neither app starts usefully without its secrets: the backend requires `JWT_SECRET`, Flask requires `SECRET_KEY`.

## Project layout

```text
compose.yaml            MongoDB for local use
therascape-backend/     Spring Boot: auth/, mood/, user/, config/
TherScape1/
  app/routes.py         Web routes
  app/models/           Chat, crisis check, mood keywords, video list
  app/services/         Calls to the backend
  tests/                Web app tests
```

## Known limitations

- Voice chat does not work in Brave: it offers the speech recognition feature, but every attempt ends in a network error. The new front end therefore stays in text mode there and says why, so replies are not read aloud either.
- Mood labels are rough. They come from a short list of words and phrases with only simple negation, so many messages are labelled wrongly or neutral.
- Crisis detection is basic keyword matching in English and is not a reliable safety system. It will miss things and can raise false alarms. Do not rely on it to keep anyone safe.
- Recent chat messages are kept in the browser's session cookie, which is signed but not encrypted, and has a size limit.
- Logging out does not revoke the token; it expires on its own.
- The login limit is held in memory, can be used to lock someone else out, and does not cover one password tried on many emails.
- Registration reveals whether an email already has an account. Emails are not verified.
- Setup is for local development only: no HTTPS and no deployment configuration.

## Author

[Abhishek Pandey](https://github.com/Abhishek-Pandey786)
