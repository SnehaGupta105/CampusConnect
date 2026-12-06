from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.html import strip_tags

from .models import AuditLog, Role


class EmailVerificationTokenGenerator(PasswordResetTokenGenerator):
    """Same mechanism as Django's password-reset tokens, different salt/hash
    so a verification link can never be replayed as a password-reset link."""

    def _make_hash_value(self, user, timestamp):
        return f"{user.pk}{timestamp}{user.is_email_verified}"


email_verification_token = EmailVerificationTokenGenerator()
password_reset_token = PasswordResetTokenGenerator()


def _uid_for(user):
    return urlsafe_base64_encode(force_bytes(user.pk))


def decode_uid(uidb64):
    return force_str(urlsafe_base64_decode(uidb64))


def send_verification_email(user):
    uid = _uid_for(user)
    token = email_verification_token.make_token(user)
    link = f"{settings.FRONTEND_URL}/verify-email/{uid}/{token}/"

    subject = "Verify your CampusConnect email"
    html_body = render_to_string(
        "emails/verify_email.html",
        {"full_name": getattr(user.profile, "full_name", user.email), "link": link},
    )
    send_mail(
        subject=subject,
        message=strip_tags(html_body),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        html_message=html_body,
        fail_silently=False,
    )


def send_password_reset_email(user):
    uid = _uid_for(user)
    token = password_reset_token.make_token(user)
    link = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}/"

    subject = "Reset your CampusConnect password"
    html_body = render_to_string(
        "emails/reset_password.html",
        {"full_name": getattr(user.profile, "full_name", user.email), "link": link},
    )
    send_mail(
        subject=subject,
        message=strip_tags(html_body),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        html_message=html_body,
        fail_silently=False,
    )


def send_verification_decision_email(user, approved, reason=""):
    subject = "CampusConnect account verification update"
    if approved:
        message = (
            f"Hi {user.profile.full_name},\n\n"
            "Your CampusConnect account has been verified and approved by the "
            "Campus Administrator. You can now log in and use the platform.\n\n"
            "— CampusConnect"
        )
    else:
        message = (
            f"Hi {user.profile.full_name},\n\n"
            "Your CampusConnect account verification request was not approved.\n"
            f"Reason: {reason or 'Not specified.'}\n\n"
            "Please contact the Campus Administrator for more details.\n\n"
            "— CampusConnect"
        )
    send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )


def log_action(actor, action, target_description="", metadata=None):
    AuditLog.objects.create(
        actor=actor,
        action=action,
        target_description=target_description,
        metadata=metadata or {},
    )


def determine_verification_status(role_name: str) -> str:
    """Students (and any non-privileged self-registerable role) are active
    immediately; privileged roles start pending; ADMIN is never created via
    this path at all (enforced in the serializer)."""
    if role_name in Role.PRIVILEGED:
        return "pending"
    return "not_required"
