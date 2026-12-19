from django.db import models as m
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator, MaxValueValidator, RegexValidator


def label(**kw):
    return m.CharField(max_length=180, **kw)


def number(default):
    return m.PositiveIntegerField(
        default=default, validators=[MinValueValidator(1), MaxValueValidator(1440)]
    )


def choice(items):
    return label(choices=[(v, v) for v in items.split()], default=items.split()[0])


class User(AbstractUser):
    email = m.EmailField(unique=True)


class UserProfile(m.Model):
    user = m.OneToOneField(User, on_delete=m.CASCADE)
    university = label(blank=True)
    field = label(blank=True)
    biography = m.TextField(blank=True)
    avatar = label(blank=True)


class UserPreference(m.Model):
    user = m.OneToOneField(User, on_delete=m.CASCADE)
    language = choice("en so")
    theme = choice("light dark")
    daily = number(60)
    focus = number(25)
    short = number(5)
    long = number(15)


class Owned(m.Model):
    user = m.ForeignKey(User, on_delete=m.CASCADE)
    created = m.DateTimeField(auto_now_add=True)
    updated = m.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Subject(Owned):
    name = label()
    description = m.TextField(blank=True)
    color = m.CharField(
        max_length=7,
        default="#7C3AED",
        validators=[RegexValidator(r"^#[0-9a-fA-F]{6}$")],
    )
    icon = label(default="📚")

    class Meta:
        unique_together = ("user", "name")


class Material(Owned):
    title = label()
    subject = m.ForeignKey(Subject, null=True, blank=True, on_delete=m.SET_NULL)

    class Meta:
        abstract = True


class Note(Material):
    content = m.TextField(max_length=50000)
    summary = m.TextField(blank=True, editable=False)
    pinned = m.BooleanField(default=False)


class Conversation(Owned):
    title = label()
    language = choice("en so")


class Message(m.Model):
    conversation = m.ForeignKey(
        Conversation, on_delete=m.CASCADE, related_name="messages"
    )
    role = label()
    content = m.TextField()
    created = m.DateTimeField(auto_now_add=True)


class FlashcardDeck(Material):
    description = m.TextField(blank=True)


class Flashcard(Owned):
    deck = m.ForeignKey(FlashcardDeck, on_delete=m.CASCADE)
    front = m.TextField()
    back = m.TextField()
    mastered = m.BooleanField(default=False, editable=False)
    due = m.DateTimeField(null=True, editable=False)


class FlashcardReview(Owned):
    card = m.ForeignKey(Flashcard, on_delete=m.CASCADE)
    mastered = m.BooleanField()


class StudySession(Material):
    scheduled = m.DateTimeField(db_index=True)
    duration = number(25)
    actual = m.PositiveIntegerField(default=0, validators=[MaxValueValidator(1440)])
    priority = choice("Medium Low High")
    status = choice("Planned In-progress Completed Cancelled")
    timer_id = m.UUIDField(null=True, blank=True)

    class Meta:
        unique_together = ("user", "timer_id")


class LearningGoal(Owned):
    title = label()
    description = m.TextField(blank=True)
    target = number(1)
    progress = m.PositiveIntegerField(default=0)
    deadline = m.DateField()


class Quiz(Material):
    difficulty = choice("Easy Medium Hard")


class Question(m.Model):
    quiz = m.ForeignKey(Quiz, on_delete=m.CASCADE, related_name="questions")
    text = m.TextField()
    options = m.JSONField()
    correct = m.PositiveSmallIntegerField()
    explanation = m.TextField(blank=True)


class QuizAttempt(Owned):
    quiz = m.ForeignKey(Quiz, on_delete=m.CASCADE)
    score = m.PositiveIntegerField()
    total = m.PositiveIntegerField()
    started = m.DateTimeField(null=True)


class QuizAnswer(m.Model):
    attempt = m.ForeignKey(QuizAttempt, on_delete=m.CASCADE)
    question = m.ForeignKey(Question, on_delete=m.CASCADE)
    selected = m.PositiveSmallIntegerField(null=True)
    correct = m.BooleanField()
