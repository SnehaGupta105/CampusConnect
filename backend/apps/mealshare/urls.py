from rest_framework.routers import DefaultRouter
from .views import FoodShareViewSet, FoodRequestViewSet

router = DefaultRouter()
router.register("requests", FoodRequestViewSet, basename="food-request")
router.register("", FoodShareViewSet, basename="food-share")

urlpatterns = router.urls
