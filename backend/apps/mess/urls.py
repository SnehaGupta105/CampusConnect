from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import FeedbackViewSet, MenuEditorView, MenuView, WasteView

router = DefaultRouter()
router.register("feedback", FeedbackViewSet, basename="mess-feedback")

urlpatterns = [
    path("menu/", MenuView.as_view(), name="mess-menu"),
    path("menu/editor/", MenuEditorView.as_view(), name="mess-menu-editor"),
    path("waste/", WasteView.as_view(), name="mess-waste"),
] + router.urls
