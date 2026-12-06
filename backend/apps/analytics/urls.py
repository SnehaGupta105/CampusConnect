from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("manage/departments", views.DepartmentManageViewSet, basename="manage-department")
router.register("manage/hostels", views.HostelManageViewSet, basename="manage-hostel")
router.register("manage/queues", views.QueueManageViewSet, basename="manage-queue")

urlpatterns = [
    path("overview/", views.OverviewView.as_view(), name="analytics-overview"),
    path("dashboard/", views.MyDashboardView.as_view(), name="my-dashboard"),
    path("users/", views.AdminUserListView.as_view(), name="admin-users"),
    path("users/<int:user_id>/deactivate/", views.UserActiveToggleView.as_view(activate=False), name="admin-user-deactivate"),
    path("users/<int:user_id>/reactivate/", views.UserActiveToggleView.as_view(activate=True), name="admin-user-reactivate"),
    path("audit-logs/", views.AuditLogListView.as_view(), name="admin-audit-logs"),
    path("reports/<str:kind>/", views.ReportView.as_view(), name="admin-report"),
    path("manage/college/", views.CollegeView.as_view(), name="manage-college"),
] + router.urls
