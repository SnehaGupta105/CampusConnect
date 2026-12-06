from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.db.models import Q
from rest_framework import viewsets, permissions, mixins
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from .models import FoodShare, FoodRequest
from .serializers import FoodShareSerializer, FoodRequestSerializer, FoodRequestCreateSerializer
from . import services


class FoodShareViewSet(viewsets.ModelViewSet):
    serializer_class = FoodShareSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["status", "food_type", "source"]
    search_fields = ["title", "description"]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        services.expire_stale_listings(self.request.user.profile.college)
        return FoodShare.objects.filter(college=self.request.user.profile.college).select_related("sharer__profile")

    def perform_create(self, serializer):
        serializer.save(sharer=self.request.user, college=self.request.user.profile.college)

    @action(detail=False, methods=["get"])
    def stats(self, request):
        return Response(services.impact_stats(request.user.profile.college))


class FoodRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["food_share", "status"]

    def get_serializer_class(self):
        return FoodRequestCreateSerializer if self.action == "create" else FoodRequestSerializer

    def get_queryset(self):
        user = self.request.user
        qs = FoodRequest.objects.filter(food_share__college=user.profile.college).select_related(
            "requester__profile", "food_share__sharer"
        )
        if user.is_superuser or user.profile.role.name == "admin":
            return qs
        return qs.filter(Q(requester_id=user.id) | Q(food_share__sharer_id=user.id))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        food_share = serializer.validated_data["food_share"]
        try:
            obj = services.create_request(food_share, request.user, serializer.validated_data.get("message", ""))
        except DjangoValidationError as e:
            raise DRFValidationError(str(e))
        return Response(FoodRequestSerializer(obj).data, status=201)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._decide(request, services.approve_request)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._decide(request, services.reject_request)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        return self._decide(request, services.complete_request)

    def _decide(self, request, fn):
        obj = self.get_object()
        try:
            fn(obj, request.user)
        except DjangoPermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        except DjangoValidationError as e:
            raise DRFValidationError(str(e))
        return Response(FoodRequestSerializer(obj).data)
