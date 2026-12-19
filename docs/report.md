# GaraadAI implementation report

## Delivered

The local MVP supports registration, email or username login, logout, protected pages, account editing and deletion, password changes, subject and note CRUD, pinning, text and Markdown export, deck and card management, spaced review, scheduled sessions, a timestamp-based timer, quizzes with server scoring, manual goals, dashboard charts, theme and language preferences. Optional AI routes provide chat history, regeneration, note tools and quiz or card generation. No model was downloaded. No remote repository or deployment was created.

## Source and dependencies

All files are new. See [README](../README.md) for the directory guide and screenshots. Run git ls-files for the manifest. The backend uses one study app with shared permissions and serializers. The frontend groups related screens in Public, Dashboard, Library, Practice and Tools. The [architecture diagram](architecture.md) covers the 16 models and security decisions. [API reference](api.md) lists the routes and payloads.

Python 3.12.16, Node 24.19.0, npm 11.17.0 and Git 2.55 were available. Installed Django, DRF, Simple JWT with blacklisting, django-cors-headers, dotenv, Requests and Black in backend/.venv. npm installed React, React DOM, Vite, React Router DOM, Axios, Recharts, React Markdown, remark-gfm, Lucide React, local Inter and Plus Jakarta Sans fonts, Prettier and Playwright. requirements.txt and package-lock.json record versions.

## Verification

| Command | Actual result |
|---|---|
| python manage.py check | No issues |
| python manage.py makemigrations --check | No changes detected |
| python manage.py migrate | Applied initial migrations successfully. Repeat found none pending |
| python manage.py test | 8 passed in 13.735 seconds |
| npm run build | Passed with bundle size and dependency directive warnings |
| npm test | 1 Edge workflow passed in 22.4 seconds |

Django tests cover auth, refresh, protected requests, CSRF, CRUD, preferences, isolation, invalid subject references, quiz answer hiding and scoring, invalid generated items, mocked connection failure and duplicate timer protection. Edge registered a generated test student, checked protected navigation, switched theme and language, created a subject and note, reviewed a card, submitted a quiz, completed a session, logged out, rejected a bad password, logged back in and refreshed. Landing, dashboard and chat passed horizontal overflow assertions at 375, 768, 1024 and 1440 pixels. Screenshots used an empty test account. No lint script is configured. Loading states, live AI quality, every screen size, full timer intervals and all settings flows were not independently tested.

## Remaining work and limitations

1. Test actual Ollama inference in English and Somali on your hardware. Review translated copy with a native speaker. Some validation strings, chart labels and dates still use English or browser defaults.
2. The planner filters a list by day or seven-day range. A calendar grid, automatic activity-linked goals, due-only flashcard queue, separate global search, account dropdown, full quiz question editing and quiz countdown remain open. Avatars use initials. Timer state resets on reload. A new timer duration preference may require a reload.
3. The dashboard loads all pages of the student's records. Split large JS bundles, fetch only changed records, move long-term aggregates to Django and add more browser tests. Empty conversations may persist after an unavailable model request. Model requests are synchronous. There is no offline inference fallback.
4. The app is for local development. Review security settings, authentication throttling, deployment configuration and backup plans before handling other students' data. See [security boundary](architecture.md).

## Run and publish

The [README](../README.md) gives exact Windows backend, frontend, test, local URL and Ollama setup instructions. Use [development.md](development.md) for troubleshooting.

When ready, create an empty garaad-ai repository on GitHub under hafsaZtudIO. Review the local commit and confirm the repository visibility. Only run the final commands when you intend to publish.

```powershell
git status
git ls-files
git log -1
git remote add origin https://github.com/hafsaZtudIO/garaad-ai.git
git push -u origin main
```

For the source ZIP, initialize Git and commit the extracted files first. The ZIP omits Git history, dependencies, secrets and local databases.
