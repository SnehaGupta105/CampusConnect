from django.db.models import Q
from django.utils import timezone
from rest_framework import mixins, permissions, views, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from apps.notifications.services import notify, notify_many, users_with_role
from . import recommender
from .models import CATEGORY_HANDLER_ROLES, DirectoryEntry, FAQ, SupportRequest
from .serializers import (
    CATEGORY_LIST, DirectoryEntrySerializer, FAQSerializer, RespondSerializer,
    SuggestQuerySerializer, SupportCreateSerializer, SupportRequestSerializer,
)


def _role(user):
    profile = getattr(user, "profile", None)
    return profile.role.name if profile else None


def can_handle(user, category: str) -> bool:
    if user.is_superuser or _role(user) == "admin":
        return True
    return _role(user) == CATEGORY_HANDLER_ROLES.get(category)


def handled_categories(user):
    if user.is_superuser or _role(user) == "admin":
        return [c["value"] for c in CATEGORY_LIST]
    return [cat for cat, role in CATEGORY_HANDLER_ROLES.items() if role == _role(user)]


class CategoriesView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(CATEGORY_LIST)


class SuggestView(views.APIView):
    """POST /api/accessbridge/suggest/ {"query": "..."} — queries are not stored."""
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def post(self, request):
        s = SuggestQuerySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        result = recommender.suggest(s.validated_data["query"], request.user.profile.college)
        return Response({
            "suggestions": result["suggestions"],
            "faqs": FAQSerializer(result["faqs"], many=True).data,
            "directory": DirectoryEntrySerializer(result["directory"], many=True).data,
            "safety_notice": result["safety_notice"],
            "method": "keyword-matching",
        })


class DirectoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = DirectoryEntrySerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["category"]
    search_fields = ["name", "description"]
    pagination_class = None

    def get_queryset(self):
        return DirectoryEntry.objects.filter(college=self.request.user.profile.college, is_active=True)


class FAQViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = FAQSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["category"]
    search_fields = ["question", "answer"]
    pagination_class = None

    def get_queryset(self):
        return FAQ.objects.filter(college=self.request.user.profile.college, is_active=True)


class SupportRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["category", "status"]

    def get_serializer_class(self):
        return SupportCreateSerializer if self.action == "create" else SupportRequestSerializer

    def get_queryset(self):
        user = self.request.user
        qs = SupportRequest.objects.filter(college=user.profile.college).select_related(
            "submitted_by__profile", "responded_by__profile"
        )
        # You see what you sent, plus whatever lands in the categories your role handles.
        return qs.filter(Q(submitted_by=user) | Q(category__in=handled_categories(user)))

    def create(self, request, *args, **kwargs):
        s = SupportCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = s.save(submitted_by=request.user, college=request.user.profile.college)
        handler_role = CATEGORY_HANDLER_ROLES.get(obj.category)
        if handler_role:   # who it is from is deliberately not mentioned, so anonymous requests stay anonymous
            notify_many([u.id for u in users_with_role(obj.college, handler_role) if u.id != request.user.id], "support_new",
                        f"New {obj.get_category_display()} support request", "A student is waiting for a reply.",
                        "/accessbridge?tab=support", "normal", dedupe_prefix=f"support-new:{obj.id}")
        data = SupportRequestSerializer(obj, context={"request": request}).data
        crisis = recommender.is_crisis(f"{obj.subject} {obj.message}")
        return Response({**data, "safety_notice": recommender.settings.ACCESSBRIDGE_CRISIS_MESSAGE if crisis else None}, status=201)

    @action(detail=True, methods=["post"])
    def respond(self, request, pk=None):
        obj = self.get_object()
        if not can_handle(request.user, obj.category):
            raise PermissionDenied("Only the responsible office or an administrator can respond to this request.")
        s = RespondSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj.response = s.validated_data["response"]
        obj.status = s.validated_data["status"]
        obj.responded_by = request.user
        obj.responded_at = timezone.now()
        obj.save(update_fields=["response", "status", "responded_by", "responded_at", "updated_at"])
        notify(obj.submitted_by, "support_reply", f"Reply to your support request: {obj.subject}"[:200], obj.response[:300],
               "/accessbridge?tab=support", "high", f"support-reply:{obj.id}:{obj.status}")
        return Response(SupportRequestSerializer(obj, context={"request": request}).data)
