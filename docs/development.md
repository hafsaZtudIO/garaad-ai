# Learn the code by following a note

1. Open frontend/src/Library.jsx. Editor keeps the draft in React state. Save passes the form to the shared Context in main.jsx. The browser does not write SQLite files.
2. services/api.js uses Axios to send POST /api/notes/ with JSON. REST identifies the collection by URL and the operation by HTTP method. GET reads, POST creates, PATCH changes fields and DELETE removes a record.
3. Django config/urls.py routes the request to study/views.py. DRF checks the bearer token. OwnedView constructs a serializer from Note, filters the subject choices to the current student and sets the owner on the server. A forged subject ID fails validation.
4. The Django ORM maps the object to a row in db.sqlite3. The subject column stores a foreign key. Deleting a subject sets that column to null. After saving, React reloads data and redraws the lists and charts.
5. Summarize sends the note ID to Django. study/ai.py builds a language-specific tutor instruction and calls the configured Ollama chat endpoint. The original content stays intact. A summary has its own column. Other transformations are temporary. Generation requests JSON and validates it before committing records.

## Signing in

Django validates a password against its hash. The API issues a short-lived access token and a refresh cookie. On reload the browser first obtains a CSRF token, then sends a refresh request with the cookie and CSRF header. Axios retries expired requests once. A failed refresh returns the student to login. Use the same hostname for both servers.

## Add a feature

For a note tag, add a blank CharField on Note and run the commands below in backend. Review the migration before applying it. Add the field to Library.jsx, the search expression, and both locale files. Write a test for saving a tag and another ensuring a different student cannot read it.

```powershell
.\.venv\Scripts\python.exe manage.py makemigrations study
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py test
```

To create an admin, run `.\.venv\Scripts\python.exe manage.py createsuperuser`. To add three optional subjects to an existing account, run `.\.venv\Scripts\python.exe manage.py demo USERNAME`.

## Troubleshooting

- Missing python command on this PC? Use the .venv executable in the README. It was created with the bundled Python runtime. Recreate the environment after moving the repository.
- Missing DJANGO_SECRET_KEY? Follow the fresh-clone secret generation step. Never use the example placeholder.
- 403 or blocked requests? Check localhost versus 127.0.0.1, the exact port and CORS_ALLOWED_ORIGINS. Restart Django and reload after signing in to Django admin.
- Missing table? Run migrate against the intended database. Back up db.sqlite3 before schema changes.
- Ollama unavailable? Check ollama list and model spelling, then start the service. Shorten large notes or increase OLLAMA_TIMEOUT for slow hardware. Generated JSON may fail validation. Try fewer questions.
- Browser tests require Edge and free ports. Stop running development servers first. The browser test database is separate from personal data.
