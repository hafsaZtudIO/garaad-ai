from django.contrib import admin
from django.urls import path, include
from study import accounts, views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(views.router.urls)),
]
for key in ["dashboard", "analytics"]:
    urlpatterns.append(path("api/" + key + "/", views.dashboard))
for key in ["profile", "account", "preferences", "auth/me", "auth/change-password"]:
    urlpatterns.append(
        path("api/" + key + "/", accounts.account, {"action": key.split("/")[-1]})
    )
for key in ["csrf", "register", "login", "logout", "refresh"]:
    urlpatterns.append(path("api/auth/" + key + "/", accounts.auth, {"action": key}))
