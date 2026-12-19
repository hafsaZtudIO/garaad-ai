from django.core.management.base import BaseCommand
from study.models import Subject, User


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("username")

    def handle(self, username, **kwargs):
        user = User.objects.get(username=username)
        for name in ["Mathematics", "Software Engineering", "English"]:
            Subject.objects.get_or_create(user=user, name=name)
