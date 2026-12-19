from django.contrib.auth import authenticate, password_validation
from django.core.exceptions import ValidationError as Bad
from django.middleware.csrf import get_token
from rest_framework.decorators import (
    api_view,
    permission_classes,
    authentication_classes,
)
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from rest_framework import serializers as s
from rest_framework_simplejwt.tokens import RefreshToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from django.conf import settings
from django.db import transaction, IntegrityError
from .models import User, UserPreference, UserProfile


class Identity(s.ModelSerializer):
    class Meta:
        model = User
        fields = ["username", "email", "first_name", "last_name"]
        extra_kwargs = {"first_name": {"required": True, "allow_blank": False}}

    def validate_username(self, value):
        if "@" in value:
            raise ValidationError("Use a username without @")
        return value.lower()

    def validate_email(self, value):
        return value.lower()


class Preferences(s.ModelSerializer):
    class Meta:
        model = UserPreference
        exclude = ["user"]


class Profile(s.ModelSerializer):
    class Meta:
        model = UserProfile
        exclude = ["user"]


def save_user(data, user=None):
    identity = Identity(user, data=data, partial=bool(user))
    identity.is_valid(raise_exception=True)
    profile = Profile(data=data, partial=True)
    profile.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            if not user:
                password = data.get("password")
                if not isinstance(password, str) or password != data.get("confirm"):
                    raise ValidationError("Passwords must match")
                password_validation.validate_password(
                    password, User(**identity.validated_data)
                )
                user = User.objects.create_user(
                    password=password, **identity.validated_data
                )
            else:
                identity.save()
            UserProfile.objects.update_or_create(
                user=user, defaults=profile.validated_data
            )
            return user
    except IntegrityError:
        raise ValidationError("Username or email already registered")
    except Bad as e:
        raise ValidationError(e.messages)


@api_view(["GET", "POST"])
@permission_classes([])
@authentication_classes([])
def auth(request, action):
    from rest_framework.authentication import SessionAuthentication

    SessionAuthentication().enforce_csrf(request)
    if request.method == "GET":
        return Response({"csrf": get_token(request)})
    d = request.data
    token = request.COOKIES.get("refresh", "")
    if action == "logout":
        try:
            RefreshToken(token).blacklist()
        except TokenError:
            pass
        response = Response({})
        response.delete_cookie("refresh", path="/api/auth/")
        return response
    if action == "refresh":
        if not token:
            return Response({"detail": "Sign in again"}, 401)
        serializer = TokenRefreshSerializer(data={"refresh": token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError:
            return Response({"detail": "Sign in again"}, 401)
        return Response({"access": serializer.validated_data["access"]})
    if action == "register":
        user = save_user(d)
    elif action == "login":
        name = str(d.get("username", "")).lower().strip()
        if "@" in name:
            name = (
                User.objects.filter(email=name)
                .values_list("username", flat=True)
                .first()
            )
        user = authenticate(username=name or "", password=str(d.get("password", "")))
        if not user:
            return Response({"detail": "Invalid username or password"}, 401)
    else:
        return Response({}, 404)
    response = Response(
        {"access": str((refresh := RefreshToken.for_user(user)).access_token)},
        201 if action == "register" else 200,
    )
    response.set_cookie(
        "refresh",
        str(refresh),
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax",
        path="/api/auth/",
        max_age=86400 if d.get("remember") else None,
    )
    return response


@api_view(["GET", "PATCH", "POST", "DELETE"])
def account(request, action):
    u = request.user
    d = request.data
    if action == "preferences":
        p = Preferences(
            UserPreference.objects.get_or_create(user=u)[0], data=d, partial=True
        )
        p.is_valid(raise_exception=True)
        if request.method == "PATCH":
            p.save()
        return Response(p.data)
    if action == "profile" and request.method == "PATCH":
        save_user(d, u)
    if (action, request.method) in [("account", "DELETE"), ("change-password", "POST")]:
        if not u.check_password(str(d.get("password", ""))):
            raise ValidationError("Incorrect password")
        if action == "account":
            u.delete()
            return Response({}, 200)
        new = str(d.get("new", ""))
        try:
            password_validation.validate_password(new, u)
        except Bad as e:
            raise ValidationError(e.messages)
        u.set_password(new)
        u.save()
    return Response(
        {
            **Identity(u).data,
            **Profile(UserProfile.objects.get_or_create(user=u)[0]).data,
        }
    )
