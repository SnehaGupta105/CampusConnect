from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions, mixins, status, views
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from .models import BloodDonor, BloodRequest, BloodResponse
from .serializers import (
    BloodDonorSerializer, CompatibleDonorSerializer, BloodRequestSerializer,
    BloodResponseSerializer, CloseRequestSerializer,
)
from . import services


class MyDonorProfileView(views.APIView):
    """/api/blood/donors/me/ — your own standing offer to donate.

    Registration is explicit opt-in: GET never creates a record (a user who
    merely opens the Blood page must not become a listed donor), POST
    registers/updates with a required blood_group, PATCH edits an existing
    record (e.g. toggling availability)."""
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def get(self, request):
        donor = BloodDonor.objects.filter(user=request.user).first()
        if donor is None:
            return Response({"registered": False})
        return Response({"registered": True, **BloodDonorSerializer(donor).data})

    def post(self, request):
        donor = BloodDonor.objects.filter(user=request.user).first()
        serializer = BloodDonorSerializer(donor, data=request.data)  # blood_group required
        serializer.is_valid(raise_exception=True)
        if donor is None:
            serializer.save(user=request.user, college=request.user.profile.college)
        else:
            serializer.save()
        return Response({"registered": True, **serializer.data})

    def patch(self, request):
        donor = BloodDonor.objects.filter(user=request.user).first()
        if donor is None:
            raise DRFValidationError("Register as a donor first.")
        serializer = BloodDonorSerializer(donor, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"registered": True, **serializer.data})


class CompatibleDonorSearchView(mixins.ListModelMixin, viewsets.GenericViewSet):
    """GET /api/blood/donors/compatible/?blood_group=A%2B — names and blood
    groups only, never contact info."""
    serializer_class = CompatibleDonorSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def get_queryset(self):
        blood_group = self.request.query_params.get("blood_group")
        if not blood_group:
            return BloodDonor.objects.none()
        return services.find_compatible_donors(self.request.user.profile.college, blood_group)


class BloodRequestViewSet(viewsets.ModelViewSet):
    serializer_class = BloodRequestSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["status", "urgency", "blood_group_needed"]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return BloodRequest.objects.filter(college=self.request.user.profile.college).select_related("requester__profile")

    def perform_create(self, serializer):
        req = serializer.save(requester=self.request.user, college=self.request.user.profile.college)
        services.notify_donors(req)

    @action(detail=True, methods=["post"])
    def respond(self, request, pk=None):
        req = self.get_object()
        donor = BloodDonor.objects.filter(user=request.user).first()
        if donor is None:
            raise DRFValidationError("Register as a blood donor first to respond to requests.")
        try:
            response_obj = services.respond_to_request(req, donor)
        except DjangoValidationError as e:
            raise DRFValidationError(str(e))
        return Response({"id": response_obj.id, "status": response_obj.status}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="responses")
    def list_responses(self, request, pk=None):
        req = self.get_object()
        if req.requester_id != request.user.id and not request.user.is_superuser:
            raise DRFPermissionDenied("Only the requester can view responses to this request.")
        qs = req.responses.select_related("donor__user__profile")
        return Response(BloodResponseSerializer(qs, many=True).data)

    @action(detail=True, methods=["post"])
    def confirm_response(self, request, pk=None):
        req = self.get_object()
        response_obj = get_object_or_404(BloodResponse, request=req, id=request.data.get("response_id"))
        try:
            services.confirm_response(response_obj, request.user)
        except DjangoPermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        return Response(BloodResponseSerializer(response_obj).data)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        req = self.get_object()
        serializer = CloseRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            services.close_request(req, request.user, serializer.validated_data["fulfilled"])
        except DjangoPermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        return Response(BloodRequestSerializer(req).data)
