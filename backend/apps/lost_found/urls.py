from rest_framework.routers import DefaultRouter
from .views import LostItemViewSet, FoundItemViewSet, ClaimRequestViewSet

router = DefaultRouter()
router.register("lost", LostItemViewSet, basename="lost-item")
router.register("found", FoundItemViewSet, basename="found-item")
router.register("claims", ClaimRequestViewSet, basename="claim-request")

urlpatterns = router.urls
