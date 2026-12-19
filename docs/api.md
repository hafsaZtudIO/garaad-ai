# API reference

All paths start with /api/ and end in a slash. Send JSON. In Postman, keep cookies enabled. GET auth/csrf/ first. Copy its csrf property to X-CSRFToken on authentication POST requests. Send the returned access value in Authorization as Bearer followed by a space and the token. Refresh uses the cookie.

| Method | Path | Body or result |
|---|---|---|
| POST | auth/register/ | first_name, optional last_name, username, email, password, confirm, optional university and field |
| POST | auth/login/ | username accepts email too, password, optional remember |
| POST | auth/refresh/, auth/logout/ | cookie and CSRF |
| GET | auth/me/ | identity and profile |
| POST | auth/change-password/ | password and new |
| GET, PATCH | profile/, preferences/ | identity or language, theme, daily, focus, short, long |
| DELETE | account/ | password |
| GET | dashboard/, analytics/ | summary counts, average and minutes |
| GET | quiz-attempts/ | paginated attempt history |
| POST | notes/{id}/summarize/ | task and language. Summarize saves a separate summary |
| POST | conversations/{id}/messages/ | content |
| POST | conversations/{id}/regenerate/ | empty object |
| POST | quizzes/generate/ | title, optional subject, topic or note ID, count, difficulty, kind, language |
| POST | quizzes/{id}/submit/ | answers in order, zero-based index or null, optional started timestamp |
| POST | flashcards/generate/ | deck ID or source note ID, topic or note, count, language |
| POST | flashcards/{id}/review/ | mastered boolean |

Collections accept GET and POST. Append {id}/ for GET, PATCH and DELETE. Use ?page=2, ?search=term, and applicable subject, deck or status filters. Page size is 100. Most lists sort by latest update. Optional subject references use IDs.

| Collection | Typical fields |
|---|---|
| subjects/ | name, description, icon, color |
| notes/ | title, subject, content, pinned |
| decks/ | title, subject, description |
| flashcards/ | deck, front, back |
| conversations/ | title, language en or so |
| study-sessions/ | title, subject, scheduled ISO timestamp, duration, actual, status, priority, optional timer_id UUID |
| goals/ | title, description, deadline YYYY-MM-DD, target, progress |
| quizzes/ | title, difficulty, optional subject, questions at creation |

Example POST quizzes/

```json
{"title":"Arithmetic","questions":[{"text":"2 + 2?","options":["3","4"],"correct":1,"explanation":"Two pairs make four."}]}
```

POST quizzes/{id}/submit/ with {"answers":[1]}. Submitting grades the attempt and returns feedback. GET quiz detail omits solutions. PATCH edits quiz metadata only.

Expect 200 for reads and actions, 201 for creation, 204 for resource deletion, 400 validation errors, 401 missing credentials, 403 failed CSRF, 404 unavailable resources, 429 throttling and 503 provider outages. Errors use DRF field arrays, lists or detail messages.
