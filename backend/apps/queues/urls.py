from rest_framework.routers import DefaultRouter
from .views import QueueServiceViewSet, QueueTokenViewSet

router = DefaultRouter()
router.register("services", QueueServiceViewSet, basename="queue-service")
router.register("tokens", QueueTokenViewSet, basename="queue-token")

urlpatterns = router.urls
