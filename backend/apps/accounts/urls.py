from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

urlpatterns = [
    # Auth
    path("auth/register/", views.RegisterView.as_view(), name="auth-register"),
    path("auth/login/", views.CustomTokenObtainPairView.as_view(), name="auth-login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", views.LogoutView.as_view(), name="auth-logout"),
    path("auth/verify-email/<str:uidb64>/<str:token>/", views.VerifyEmailView.as_view(), name="auth-verify-email"),
    path("auth/resend-verification/", views.ResendVerificationEmailView.as_view(), name="auth-resend-verification"),
    path("auth/forgot-password/", views.ForgotPasswordView.as_view(), name="auth-forgot-password"),
    path("auth/reset-password/", views.ResetPasswordConfirmView.as_view(), name="auth-reset-password"),

    # Profile
    path("profile/me/", views.MeView.as_view(), name="profile-me"),

    # Admin: RBAC verification workflow
    path("accounts/pending-verifications/", views.PendingVerificationListView.as_view(), name="pending-verifications"),
    path("accounts/verify/<int:profile_id>/", views.VerifyStaffView.as_view(), name="verify-staff"),
]
