from django.contrib import admin
from django.apps import apps
from django.contrib.auth.admin import UserAdmin
from .models import User

for model in apps.get_app_config("study").get_models():
    admin.site.register(model, UserAdmin if model == User else None)
