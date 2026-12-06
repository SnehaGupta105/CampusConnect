from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status, views
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import User, Profile
from .permissions import IsAdmin
from .serializers import (
    RegisterSerializer, MeSerializer, ProfileUpdateSerializer,
    CustomTokenObtainPairSerializer, ForgotPasswordSerializer, ResetPasswordSerializer,
    ResendVerificationSerializer, PendingVerificationSerializer, VerifyDecisionSerializer,
)
from . import services
from apps.notifications.services import notify, notify_many, users_with_role


class RegisterView(generics.CreateAPIView):
    """POST /api/auth/register/ — open to anyone. Creates the account,
    fires a real verification email, and tells the frontend whether the
    account needs admin approval before it can log in."""
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        services.send_verification_email(user)
        services.log_action(actor=user, action="user_registered", target_description=user.email,
                             metadata={"role": user.profile.role.name})

        requires_verification = user.profile.verification_status == Profile.VERIFICATION_PENDING
        if requires_verification:
            notify_many([a.id for a in users_with_role(user.profile.college, "admin")], "admin_task",
                        f"New {user.profile.role.get_name_display()} account awaiting verification", f"{user.profile.full_name} ({user.email})",
                        "/admin/verifications", "normal", dedupe_prefix=f"verify-new:{user.id}")
        return Response(
            {
                "message": (
                    "Registration successful. Verification required by Campus Administrator."
                    if requires_verification
                    else "Registration successful. Please check your email to verify your address."
                ),
                "requires_admin_verification": requires_verification,
                "user": MeSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class CustomTokenObtainPairView(TokenObtainPairView):
    """POST /api/auth/login/"""
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]


class LogoutView(views.APIView):
    """POST /api/auth/logout/  body: {"refresh": "<token>"} — blacklists it."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            return Response({"detail": "refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token = RefreshToken(refresh)
            token.blacklist()
        except Exception:
            return Response({"detail": "Invalid or already-expired token."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_205_RESET_CONTENT)


class VerifyEmailView(views.APIView):
    """GET /api/auth/verify-email/<uidb64>/<token>/"""
    permission_classes = [permissions.AllowAny]

    def get(self, request, uidb64, token):
        try:
            pk = services.decode_uid(uidb64)
            user = User.objects.get(pk=pk)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            return Response({"detail": "Invalid verification link."}, status=status.HTTP_400_BAD_REQUEST)

        if not services.email_verification_token.check_token(user, token):
            return Response({"detail": "This verification link is invalid or has expired."},
                             status=status.HTTP_400_BAD_REQUEST)

        user.is_email_verified = True
        user.save(update_fields=["is_email_verified"])
        services.log_action(actor=user, action="email_verified", target_description=user.email)
        return Response({"detail": "Email verified successfully."}, status=status.HTTP_200_OK)


class ResendVerificationEmailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            # Do not leak whether the account exists.
            return Response({"detail": "If that account exists, a verification email has been sent."})

        if not user.is_email_verified:
            services.send_verification_email(user)
        return Response({"detail": "If that account exists, a verification email has been sent."})


class ForgotPasswordView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        try:
            user = User.objects.get(email__iexact=email)
            services.send_password_reset_email(user)
        except User.DoesNotExist:
            pass  # don't leak account existence
        return Response({"detail": "If that account exists, a password reset email has been sent."})


class ResetPasswordConfirmView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            pk = services.decode_uid(data["uid"])
            user = User.objects.get(pk=pk)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            return Response({"detail": "Invalid reset link."}, status=status.HTTP_400_BAD_REQUEST)

        if not services.password_reset_token.check_token(user, data["token"]):
            return Response({"detail": "This reset link is invalid or has expired."},
                             status=status.HTTP_400_BAD_REQUEST)

        user.set_password(data["new_password"])
        user.save(update_fields=["password"])
        services.log_action(actor=user, action="password_reset", target_description=user.email)
        return Response({"detail": "Password has been reset successfully. You can now log in."})


class MeView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/profile/me/"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        profile = request.user.profile
        serializer = ProfileUpdateSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(MeSerializer(request.user).data)


class PendingVerificationListView(generics.ListAPIView):
    """GET /api/accounts/pending-verifications/ — admin only."""
    permission_classes = [permissions.IsAuthenticated, IsAdmin]
    serializer_class = PendingVerificationSerializer

    def get_queryset(self):
        qs = Profile.objects.filter(
            verification_status=Profile.VERIFICATION_PENDING
        ).select_related("user", "role", "college")
        college_id = self.request.query_params.get("college")
        if college_id:
            qs = qs.filter(college_id=college_id)
        return qs.order_by("created_at")


class VerifyStaffView(views.APIView):
    """POST /api/accounts/verify/<profile_id>/ — admin only.
    body: {"action": "approve" | "reject", "reason": "..."}"""
    permission_classes = [permissions.IsAuthenticated, IsAdmin]

    def post(self, request, profile_id):
        profile = get_object_or_404(Profile, id=profile_id)
        serializer = VerifyDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]
        reason = serializer.validated_data.get("reason", "")

        if profile.verification_status != Profile.VERIFICATION_PENDING:
            return Response(
                {"detail": f"This profile is not pending verification (current status: {profile.verification_status})."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == "approve":
            profile.verification_status = Profile.VERIFICATION_APPROVED
        else:
            profile.verification_status = Profile.VERIFICATION_REJECTED
            profile.rejection_reason = reason

        profile.verified_by = request.user
        profile.verified_at = timezone.now()
        profile.save(update_fields=["verification_status", "rejection_reason", "verified_by", "verified_at"])

        services.send_verification_decision_email(profile.user, approved=(action == "approve"), reason=reason)
        services.log_action(
            actor=request.user,
            action=f"staff_verification_{action}d",
            target_description=profile.user.email,
            metadata={"reason": reason},
        )

        notify(profile.user, "account", "Your account has been approved" if action == "approve" else "Your account verification was not approved",
               "You can now use CampusConnect." if action == "approve" else (reason or "Contact the Campus Administrator for details."),
               "/dashboard", "high", f"verify-decision:{profile.id}:{action}")
        return Response(PendingVerificationSerializer(profile).data)
