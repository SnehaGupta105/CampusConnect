from rest_framework import permissions, serializers, views
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.accounts.permissions import IsAccountActive, IsAdmin
from . import complaints, insights, search


class ClassifySerializer(serializers.Serializer):
    text = serializers.CharField(min_length=5, max_length=1500)


class ClassifyComplaintView(views.APIView):
    """POST /api/ai/complaints/classify/ {"text": "..."} -> suggested category, location, priority."""
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def post(self, request):
        s = ClassifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response(complaints.classify(s.validated_data["text"], request.user.profile.college))


class SearchView(views.APIView):
    """GET /api/ai/search/?q=... — natural-language search across services and live content."""
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai"

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        if len(q) < 3:
            raise ValidationError({"q": "Type at least 3 characters."})
        return Response(search.search(request.user, q[:300]))


class InsightsView(views.APIView):
    """GET /api/ai/insights/?days=30 — administrators only."""
    permission_classes = [permissions.IsAuthenticated, IsAccountActive, IsAdmin]

    def get(self, request):
        try:
            days = min(180, max(7, int(request.query_params.get("days", 30))))
        except ValueError:
            raise ValidationError({"days": "Must be a number."})
        profile = getattr(request.user, "profile", None)
        if profile is None:
            raise ValidationError("This account has no college profile.")
        return Response(insights.build(profile.college, days))
