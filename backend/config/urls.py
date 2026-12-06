from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("apps.accounts.urls")),
    path("api/campuses/", include("apps.campuses.urls")),
    path("api/complaints/", include("apps.complaints.urls")),
    path("api/lost-found/", include("apps.lost_found.urls")),
    path("api/donations/", include("apps.donations.urls")),
    path("api/mealshare/", include("apps.mealshare.urls")),
    path("api/blood/", include("apps.blood.urls")),
    path("api/accessbridge/", include("apps.accessbridge.urls")),
    path("api/queues/", include("apps.queues.urls")),
    path("api/announcements/", include("apps.announcements.urls")),
    path("api/events/", include("apps.events.urls")),
    path("api/hostel/", include("apps.hostel.urls")),
    path("api/mess/", include("apps.mess.urls")),
    path("api/ai/", include("apps.ai_services.urls")),
    path("api/notifications/", include("apps.notifications.urls")),
    path("api/analytics/", include("apps.analytics.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
