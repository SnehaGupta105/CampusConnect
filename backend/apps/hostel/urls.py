from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import HostelInfoViewSet, LeaveRequestViewSet, OverviewView, RoomRequestViewSet

router = DefaultRouter()
router.register("info", HostelInfoViewSet, basename="hostel-info")
router.register("leave", LeaveRequestViewSet, basename="leave-request")
router.register("room-requests", RoomRequestViewSet, basename="room-request")

urlpatterns = [path("overview/", OverviewView.as_view(), name="hostel-overview")] + router.urls
