from rest_framework.routers import DefaultRouter
from .views import DonationViewSet, DonationRequestViewSet

router = DefaultRouter()
# "requests" must be registered before the empty prefix, otherwise
# /requests/ would be swallowed by DonationViewSet's detail route (pk="requests").
router.register("requests", DonationRequestViewSet, basename="donation-request")
router.register("", DonationViewSet, basename="donation")

urlpatterns = router.urls
