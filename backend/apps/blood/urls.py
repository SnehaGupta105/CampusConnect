from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import MyDonorProfileView, CompatibleDonorSearchView, BloodRequestViewSet

router = DefaultRouter()
router.register("requests", BloodRequestViewSet, basename="blood-request")
router.register("donors/compatible", CompatibleDonorSearchView, basename="compatible-donor")

urlpatterns = [
    path("donors/me/", MyDonorProfileView.as_view(), name="my-donor-profile"),
] + router.urls
