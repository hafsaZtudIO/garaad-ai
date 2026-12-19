# Architecture

A single Django study app keeps related models and common ownership logic together. The project uses Django's AbstractUser with unique email before the first migration. Generated DRF serializers derive their writable fields from each model. OwnedView restricts both reads and foreign key selections to the caller. Quiz questions have separate input validation and public representations.

```mermaid
erDiagram
 User ||--o| UserProfile : has
 User ||--o| UserPreference : chooses
 User ||--o{ Subject : owns
 User ||--o{ LearningGoal : tracks
 User ||--o{ Conversation : opens
 Conversation ||--o{ Message : contains
 Subject o|--o{ Note : groups
 Subject o|--o{ StudySession : schedules
 Subject o|--o{ FlashcardDeck : groups
 FlashcardDeck ||--o{ Flashcard : contains
 Flashcard ||--o{ FlashcardReview : receives
 Subject o|--o{ Quiz : groups
 Quiz ||--|{ Question : contains
 Quiz ||--o{ QuizAttempt : receives
 QuizAttempt ||--|{ QuizAnswer : records
 Question ||--o{ QuizAnswer : graded
```

Subject deletion clears optional subject references. Deleting a deck removes its cards and reviews. Deleting a quiz removes attempts and answers. Conversation deletion removes messages. Account deletion cascades through owned data.

Dashboard counts come from the API. Recharts uses authenticated lists. Dates display in browser local time. Study time belongs to the scheduled date of completed sessions. Marking a session complete uses planned minutes unless actual minutes are entered. Timer UUIDs are unique per owner. Quiz types are inferred from choices. Goals are manual and complete when progress reaches the target.

## Security boundary

Development assumes trusted localhost, a private database file and an Ollama endpoint controlled by the student. Anyone with filesystem or privileged admin access can read study material. Markdown disables raw HTML and remote images. Account credentials use Django hashing. JWT refresh cookies use SameSite Lax, HttpOnly and a restricted path. Access tokens live in JS memory. Logout blacklists refresh tokens. Existing access tokens can remain valid until expiration.

Before production set DJANGO_DEBUG=False, replace the secret, restrict hosts and trusted origins, use same-site HTTPS and secure cookies, configure a production server, static assets, trusted proxy settings, backups, authenticated infrastructure and shared cache throttles. Run manage.py check --deploy. Review logs, data retention, rate limits and concurrency. Keep Ollama private. No production deployment was performed.
