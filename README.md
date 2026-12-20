# ![GaraadAI](frontend/public/favicon.svg) GaraadAI

**Learn. Understand. Excel.** · **Baro. Faham. Guulayso.**

Hafsa Saleban · Software Engineering Student  | Full-Stack Developer · [GitHub](https://github.com/hafsaZtudIO)

Students often keep lectures, practice questions and deadlines in different places. GaraadAI puts them in one bilingual workspace. Start with a subject, write a lecture note, test yourself, and schedule revision. A local model can help explain unfamiliar material in Somali or English.

[**Try the live demo**](https://hafsaztudio.github.io/hafsa-saleban-portfolio/garaad-ai/)

The guest demo uses sample materials and keeps changes in the current browser tab. Try the SQL quiz, review flashcards or write a note. Choose **Reset demo** to start again. Use fictional data only. Guest scoring runs in the browser. There are no accounts or Django connections in the static build. Optional English AI requires an already available browser LanguageModel. For local Ollama and persistent accounts, follow the setup instructions below.

To rebuild the static demo, run `npm ci` and `npm run build:demo` in frontend, then serve the generated demo-dist directory over HTTPS.

![Landing page in Edge](screenshots/landing1440.png)
![New student dashboard](screenshots/dashboard1440.png)

## What works locally

- Personal accounts, profile initials, preferences, English/Somali UI and dark theme
- Subject organization, pinned notes with Markdown export and search
- Manual quizzes with server grading, explanations and saved attempts
- Flashcard decks, review history, one-day and seven-day review intervals
- Date-filtered planning, Pomodoro logging, goals and Recharts analytics
- Optional Ollama chat, note tools and structured generation. Real inference still needs a local model test.

## Inside the repository

```mermaid
flowchart LR
  R[React + Vite] -->|Axios JSON| D[Django REST Framework]
  D -->|ORM| S[(SQLite)]
  D -->|local HTTP| O[Ollama]
```

| Directory | Responsibility |
|---|---|
| backend/config | Environment, middleware, routes |
| backend/study | Models, migrations, account logic, serializers, views, AI adapter and tests |
| frontend/src | JSX screens, Context, React Router, Axios, CSS and translations |
| frontend/tests | Playwright integration workflow |
| docs | [Architecture](docs/architecture.md), [API](docs/api.md), [development guide](docs/development.md), [delivery report](docs/report.md) |
| screenshots | Edge captures at four widths |

Each student owns their subjects, notes, decks, quizzes, conversations, sessions and goals. A quiz has questions and attempts. An attempt has answers. See the architecture guide for the full relationship map.

## Windows quick start

The delivered workspace already has a virtual environment, installed packages, a generated secret and migrated database. From the repository root, use two PowerShell terminals.

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py runserver localhost:8000
```

```powershell
cd frontend
npm.cmd run dev
```

Visit [GaraadAI](http://localhost:5173). Use localhost consistently. [Django admin](http://localhost:8000/admin/) requires a superuser. The [API](http://localhost:8000/api/auth/csrf/) uses JSON.

### Fresh clone only

Install Python 3.12 and Node 24 with npm. Run these commands once from the repository root in a new checkout.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -c "import pathlib,secrets; p=pathlib.Path('.env'); p.open('x').write(pathlib.Path('.env.example').read_text().replace('replace-with-generated-secret',secrets.token_urlsafe(64)))"
.\.venv\Scripts\python.exe manage.py migrate
cd ../frontend
npm.cmd ci
Copy-Item .env.example .env
```

Backend settings load from backend/.env. Set DJANGO_ALLOWED_HOSTS and CORS_ALLOWED_ORIGINS for the actual hosts and origins. The browser reads VITE_API_BASE_URL at startup, defaulting to http://localhost:8000/api. Restart after edits. Never commit .env.

### Optional local AI

Install [Ollama for Windows](https://ollama.com/download/windows). Check free RAM and storage first. Run `ollama list`. If needed start `ollama serve` in a separate terminal. Choose an installed model or, only if you want the download, run `ollama pull qwen2.5:1.5b`. Configure backend/.env and restart Django.

```ini
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:1.5b
OLLAMA_TIMEOUT=120
```

An unavailable service returns an error. Model output can contain mistakes. Check important claims against course materials.

## Verification

Stop local servers before npm test. The Windows test runner uses Edge, a separate browser.sqlite3 database, and ports 8000 and 5173.

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py makemigrations --check
.\.venv\Scripts\python.exe manage.py test
cd ../frontend
npm.cmd run build
npm.cmd test
```

## Limits and contributions

For personal development. Large libraries need selective loading, and AI output needs evaluation in both languages. See the report for remaining work. To contribute, branch from main, keep changes focused, update translations and add tests. Review staged files for student data before opening a pull request. MIT license.

