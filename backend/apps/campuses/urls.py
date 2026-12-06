from rest_framework.routers import DefaultRouter
from .views import CollegeViewSet, DepartmentViewSet, HostelViewSet, RoomViewSet

router = DefaultRouter()
router.register("colleges", CollegeViewSet, basename="college")
router.register("departments", DepartmentViewSet, basename="department")
router.register("hostels", HostelViewSet, basename="hostel")
router.register("rooms", RoomViewSet, basename="room")

urlpatterns = router.urls
