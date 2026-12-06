from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.db.models import Q
from django.http import Http404
from rest_framework import viewsets, permissions, mixins
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from apps.ai_services import images
from .models import LostItem, FoundItem, LostFoundMatch, ClaimRequest
from .serializers import (
    LostItemSerializer, FoundItemSerializer, LostFoundMatchSerializer,
    ClaimRequestSerializer, ClaimCreateSerializer, ClaimDecisionSerializer,
)
from . import services


class LostItemViewSet(viewsets.ModelViewSet):
    """Visible to the whole college (so a finder can search it), but
    identifying_details is write-only and never returned by the API."""
    serializer_class = LostItemSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["status", "category"]
    search_fields = ["item_name", "description", "location"]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return LostItem.objects.filter(college=self.request.user.profile.college).select_related("reporter__profile")

    def perform_create(self, serializer):
        instance = serializer.save(reporter=self.request.user, college=self.request.user.profile.college)
        images.attach_signature(instance)
        services.match_lost_item(instance)

    @action(detail=True, methods=["get"])
    def matches(self, request, pk=None):
        item = self.get_object()
        qs = item.matches.select_related("lost_item", "found_item").order_by("-score")
        return Response(LostFoundMatchSerializer(qs, many=True).data)


class FoundItemViewSet(viewsets.ModelViewSet):
    serializer_class = FoundItemSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["status", "category"]
    search_fields = ["item_name", "description", "location"]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return FoundItem.objects.filter(college=self.request.user.profile.college).select_related("finder__profile")

    def perform_create(self, serializer):
        instance = serializer.save(finder=self.request.user, college=self.request.user.profile.college)
        images.attach_signature(instance)
        services.match_found_item(instance)

    @action(detail=True, methods=["get"])
    def matches(self, request, pk=None):
        item = self.get_object()
        qs = item.matches.select_related("lost_item", "found_item").order_by("-score")
        return Response(LostFoundMatchSerializer(qs, many=True).data)


class ClaimRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def get_serializer_class(self):
        return ClaimCreateSerializer if self.action == "create" else ClaimRequestSerializer

    def get_queryset(self):
        user = self.request.user
        profile = user.profile
        qs = ClaimRequest.objects.filter(found_item__college=profile.college).select_related(
            "claimant__profile", "found_item__finder"
        )
        if user.is_superuser or profile.role.name == "admin":
            return qs
        # You can see claims you filed, or claims filed on items you found.
        return qs.filter(Q(claimant_id=user.id) | Q(found_item__finder_id=user.id))

    def create(self, request, *args, **kwargs):
        s = ClaimCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        found, lost = s.validated_data["found_item"], s.validated_data.get("lost_item")
        if found.college_id != request.user.profile.college_id:
            raise Http404   # other colleges' items don't exist as far as this user is concerned
        if lost is not None and lost.reporter_id != request.user.id:
            raise DRFValidationError({"lost_item": "You can only link your own lost report to a claim."})
        try:
            claim = services.create_claim(found, request.user, s.validated_data["verification_answer"], lost)
        except DjangoPermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        except DjangoValidationError as e:
            raise DRFValidationError(e.messages[0] if getattr(e, "messages", None) else str(e))
        return Response(ClaimCreateSerializer(claim).data, status=201)

    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        claim = self.get_object()
        serializer = ClaimDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            services.decide_claim(
                claim, request.user, serializer.validated_data["approve"], serializer.validated_data.get("note", "")
            )
        except DjangoPermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        except DjangoValidationError as e:
            raise DRFValidationError(str(e))
        return Response(ClaimRequestSerializer(claim).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        claim = self.get_object()
        try:
            services.complete_claim(claim, request.user)
        except DjangoPermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        except DjangoValidationError as e:
            raise DRFValidationError(str(e))
        return Response(ClaimRequestSerializer(claim).data)
