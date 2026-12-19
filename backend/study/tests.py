from rest_framework.test import APITestCase
from unittest.mock import patch
from .models import *
import requests


class Study(APITestCase):
    def setUp(self):
        self.data = dict(
            username="learner",
            email="student@example.org",
            first_name="Student",
            password="test-only-H!674a",
            confirm="test-only-H!674a",
        )
        r = self.post("auth/register", self.data)
        self.assertEqual(r.status_code, 201, r.data)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])

    def post(self, path, data):
        return self.client.post("/api/" + path + "/", data, format="json")

    def test_auth(self):
        self.client.credentials()
        self.assertEqual(self.client.get("/api/dashboard/").status_code, 401)
        self.assertEqual(self.post("auth/refresh", {}).status_code, 200)
        self.assertEqual(
            self.post(
                "auth/login", dict(self.data, username=self.data["email"])
            ).status_code,
            200,
        )
        self.assertEqual(self.post("auth/register", self.data).status_code, 400)

    def test_crud(self):
        deck = self.post("decks", dict(title="Deck")).data
        for route, data, key in [
            ("subjects", dict(name="Math"), "name"),
            ("notes", dict(title="Math", content="abc"), "title"),
            ("flashcards", dict(deck=deck["id"], front="Math", back="B"), "front"),
            (
                "study-sessions",
                dict(title="Math", scheduled="2026-05-01T12:00Z"),
                "title",
            ),
        ]:
            r = self.post(route, data)
            self.assertEqual(r.status_code, 201, r.data)
            path = f"/api/{route}/{r.data['id']}/"
            self.assertEqual(self.client.get(path).data[key], "Math")
            self.assertEqual(self.client.patch(path, {key: "New"}).data[key], "New")
            self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(
            self.client.patch("/api/preferences/", {"theme": "dark"}).data["theme"],
            "dark",
        )

    def test_isolation(self):
        other = User.objects.create(username="someone", email="b@example.org")
        sub = Subject.objects.create(user=other, name="private")
        self.assertEqual(self.client.get(f"/api/subjects/{sub.pk}/").status_code, 404)
        self.assertEqual(
            self.post(
                "notes", dict(title="n", content="x", subject=sub.pk)
            ).status_code,
            400,
        )

    def test_quiz(self):
        q = self.post(
            "quizzes",
            dict(title="q", questions=[dict(text="?", options=["a", "b"], correct=0)]),
        ).data
        self.assertNotIn("correct", q["questions"][0])
        self.assertEqual(
            self.post(f"quizzes/{q['id']}/submit", {"answers": [0]}).data["score"], 1
        )
        self.assertEqual(self.client.get("/api/dashboard/").data["average"], 100)

    @patch("study.ai.requests.post", side_effect=requests.ConnectionError)
    def test_offline(self, mock):
        chat = self.post("conversations", dict(title="hi")).data
        self.assertEqual(
            self.post(
                f"conversations/{chat['id']}/messages", dict(content="hi")
            ).status_code,
            503,
        )

    @patch("study.views.ask", return_value={"items": [{}] * 5})
    def test_invalid(self, mock):
        self.assertEqual(
            self.post("quizzes/generate", dict(title="Quiz")).status_code, 400
        )
        self.assertFalse(Quiz.objects.exists())

    def test_csrf(self):
        from rest_framework.test import APIClient

        c = APIClient(enforce_csrf_checks=True)
        self.assertEqual(c.post("/api/auth/login/", self.data).status_code, 403)
        csrf = c.get("/api/auth/csrf/").data["csrf"]
        self.assertEqual(
            c.post("/api/auth/login/", self.data, HTTP_X_CSRFTOKEN=csrf).status_code,
            200,
        )
        self.assertEqual(c.post("/api/auth/refresh/").status_code, 403)
        self.assertEqual(
            c.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=csrf).status_code, 200
        )

    def test_timer(self):
        import uuid

        d = dict(
            title="Focus",
            timer_id=str(uuid.uuid4()),
            status="Completed",
            actual=25,
            scheduled="2026-01-01T08:00Z",
        )
        self.assertEqual(self.post("study-sessions", d).status_code, 201)
        self.assertEqual(self.post("study-sessions", d).status_code, 400)
        self.assertEqual(self.client.get("/api/dashboard/").data["minutes"], 25)
