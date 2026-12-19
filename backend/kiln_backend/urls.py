from django.urls import path

from kiln_backend.views import health

urlpatterns = [
    path("api/health/", health, name="health"),
]
