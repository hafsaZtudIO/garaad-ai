from django.db import transaction, IntegrityError
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import serializers as s, viewsets, routers, filters
from rest_framework.decorators import action, api_view
from rest_framework.response import Response
from .models import *
from .ai import ask

router = routers.SimpleRouter()


class OwnedView(viewsets.ModelViewSet):
    filter_backends = [filters.SearchFilter]

    def get_queryset(self):
        qs = self.model.objects.filter(user=self.request.user).order_by("-updated")
        for field in ["subject", "deck", "status"]:
            if hasattr(self.model, field) and field in self.request.query_params:
                try:
                    qs = qs.filter(**{field: self.request.query_params[field]})
                except ValueError:
                    raise s.ValidationError(field)
        return qs

    def get_serializer_class(self):
        model_type = self.model

        class Record(s.ModelSerializer):
            class Meta:
                model = model_type
                exclude = ["user"]
                validators = []

            def get_fields(self):
                fields = super().get_fields()
                for key in ["subject", "deck"]:
                    if key in fields:
                        fields[key].queryset = fields[key].queryset.filter(
                            user=self.context["request"].user
                        )
                return fields

            def to_representation(self, obj):
                data = super().to_representation(obj)
                if isinstance(obj, Conversation):
                    data["messages"] = list(
                        obj.messages.order_by("id").values("role", "content")
                    )
                if isinstance(obj, Quiz):
                    data["questions"] = list(
                        obj.questions.order_by("id").values("text", "options")
                    )
                return data

        return Record

    def persist(self, serializer):
        try:
            with transaction.atomic():
                serializer.save(user=self.request.user)
        except IntegrityError:
            raise s.ValidationError("Duplicate record")

    perform_create = perform_update = persist


class Notes(OwnedView):
    @action(detail=True, methods=["post"])
    def summarize(self, request, pk):
        obj = self.get_object()
        task = str(request.data.get("task", "Summarize"))
        result = ask(
            request,
            [dict(role="user", content=task + "\n" + obj.content)],
            request.data.get("language"),
        )
        if task == "Summarize":
            obj.summary = result
            obj.save(update_fields=["summary"])
        return Response({"result": result})


class Chats(OwnedView):
    @action(detail=True, methods=["post"])
    def messages(self, request, pk, redo=False):
        obj = self.get_object()
        history = list(obj.messages.order_by("id").values("role", "content"))
        content = str(request.data.get("content", "")).strip()
        if redo:
            if not history:
                raise s.ValidationError("Empty chat")
            history.pop()
        else:
            if not content:
                raise s.ValidationError("Enter a question")
            history.append(dict(role="user", content=content))
        answer = ask(request, history[-11:], obj.language)
        with transaction.atomic():
            if redo:
                obj.messages.last().delete()
            else:
                obj.messages.create(role="user", content=content)
            obj.messages.create(role="assistant", content=answer)
            obj.save()
        return Response({"result": answer})

    @action(detail=True, methods=["post"])
    def regenerate(self, request, pk):
        return self.messages(request, pk, True)


class Item(s.Serializer):
    text = s.CharField()
    options = s.ListField(child=s.CharField(), min_length=2, max_length=4)
    correct = s.IntegerField(min_value=0)
    explanation = s.CharField(required=False, allow_blank=True)

    def validate(self, d):
        if len(set(d["options"])) != len(d["options"]) or d["correct"] >= len(
            d["options"]
        ):
            raise s.ValidationError("Check choices and answer")
        return d


def generate(request, schema):
    d = request.data
    count = d.get("count", 5)
    if count not in [5, 10, 15, 20]:
        raise s.ValidationError("Invalid count")
    source = (
        get_object_or_404(
            Note, user=request.user, id=s.IntegerField().run_validation(d["note"])
        ).content
        if d.get("note")
        else str(d.get("topic", ""))
    )
    prompt = f"Create {count} {d.get('difficulty','')} {d.get('kind','')} items. Return JSON object with items array of {schema}. Source: {source}"
    data = ask(request, [dict(role="user", content=prompt)], d.get("language"), True)
    if (
        not isinstance(data, dict)
        or not isinstance(data.get("items"), list)
        or len(data["items"]) != count
    ):
        raise s.ValidationError("Invalid generated item count")
    return data["items"]


class Quizzes(OwnedView):
    def perform_create(self, serializer):
        items = (
            self.request.data.get("questions")
            if self.action == "create"
            else generate(
                self.request,
                "{text,options:array of choices,correct:zero-based index,explanation}",
            )
        )
        if not isinstance(items, list) or not 1 <= len(items) <= 20:
            raise s.ValidationError("Provide 1–20 questions")
        questions = Item(data=items, many=True)
        questions.is_valid(raise_exception=True)
        with transaction.atomic():
            self.persist(serializer)
            for item in questions.validated_data:
                serializer.instance.questions.create(**item)

    @action(detail=False, methods=["post"])
    def generate(self, request):
        return self.create(request)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def submit(self, request, pk):
        quiz = self.get_object()
        questions = list(quiz.questions.order_by("id"))
        answers = request.data.get("answers")
        if not isinstance(answers, list) or len(answers) != len(questions):
            raise s.ValidationError("Invalid answers")
        attempt = QuizAttempt.objects.create(
            user=request.user,
            quiz=quiz,
            total=len(answers),
            score=0,
            started=s.DateTimeField(allow_null=True).run_validation(
                request.data.get("started")
            ),
        )
        results = []
        for q, a in zip(questions, answers):
            if a is not None and (type(a) != int or not 0 <= a < len(q.options)):
                raise s.ValidationError("Invalid selection")
            QuizAnswer.objects.create(
                attempt=attempt, question=q, selected=a, correct=a == q.correct
            )
            attempt.score += int(a == q.correct)
            results.append(
                dict(
                    answer=q.options[q.correct],
                    explanation=q.explanation,
                    correct=a == q.correct,
                )
            )
        attempt.save()
        return Response(dict(score=attempt.score, results=results))


class Cards(OwnedView):
    @action(detail=False, methods=["post"])
    @transaction.atomic
    def generate(self, request):
        if request.data.get("deck"):
            deck = get_object_or_404(
                FlashcardDeck,
                user=request.user,
                id=s.IntegerField().run_validation(request.data.get("deck")),
            )
        else:
            note = get_object_or_404(
                Note,
                user=request.user,
                id=s.IntegerField().run_validation(request.data.get("note")),
            )
            deck = FlashcardDeck.objects.create(
                user=request.user, title=note.title, subject=note.subject
            )
        items = generate(request, "{front:string,back:string}")
        for item in items:
            if not isinstance(item, dict) or not all(
                isinstance(item.get(k), str) and item[k].strip()
                for k in ("front", "back")
            ):
                raise s.ValidationError("Invalid card")
            Flashcard.objects.create(
                user=request.user, deck=deck, front=item["front"], back=item["back"]
            )
        return Response({}, 201)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def review(self, request, pk):
        card = self.get_object()
        card.mastered = s.BooleanField().run_validation(request.data.get("mastered"))
        card.due = timezone.now() + timezone.timedelta(days=7 if card.mastered else 1)
        card.save()
        FlashcardReview.objects.create(
            user=request.user, card=card, mastered=card.mastered
        )
        return Response({})


class Attempts(viewsets.ReadOnlyModelViewSet):
    get_queryset = OwnedView.get_queryset
    get_serializer_class = OwnedView.get_serializer_class


for route, model, base, key in [
    ("subjects", Subject, OwnedView, "name"),
    ("notes", Note, Notes, "title"),
    ("decks", FlashcardDeck, OwnedView, "title"),
    ("flashcards", Flashcard, Cards, "front"),
    ("study-sessions", StudySession, OwnedView, "title"),
    ("conversations", Conversation, Chats, "title"),
    ("goals", LearningGoal, OwnedView, "title"),
    ("quizzes", Quiz, Quizzes, "title"),
    ("quiz-attempts", QuizAttempt, Attempts, "quiz__title"),
]:
    router.register(
        route,
        type(model.__name__ + "View", (base,), dict(model=model, search_fields=[key])),
        basename=route,
    )


@api_view(["GET"])
def dashboard(request):
    u = request.user
    scores = [100 * a.score / a.total for a in u.quizattempt_set.all()]
    return Response(
        dict(
            subjects=u.subject_set.count(),
            notes=u.note_set.count(),
            quizzes=len(scores),
            average=round(sum(scores) / len(scores)) if scores else None,
            flashcards=u.flashcard_set.count(),
            minutes=sum(
                x.actual for x in u.studysession_set.filter(status="Completed")
            ),
        )
    )
