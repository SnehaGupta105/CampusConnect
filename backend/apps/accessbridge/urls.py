from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CategoriesView, DirectoryViewSet, FAQViewSet, SuggestView, SupportRequestViewSet

router = DefaultRouter()
router.register("directory", DirectoryViewSet, basename="directory")
router.register("faqs", FAQViewSet, basename="faq")
router.register("support", SupportRequestViewSet, basename="support-request")

urlpatterns = [
    path("categories/", CategoriesView.as_view(), name="accessbridge-categories"),
    path("suggest/", SuggestView.as_view(), name="accessbridge-suggest"),
] + router.urls
