from rest_framework import viewsets, permissions
from django_filters.rest_framework import DjangoFilterBackend
from .models import College, Department, Hostel, Room
from .serializers import CollegeSerializer, DepartmentSerializer, HostelSerializer, RoomSerializer


class CollegeViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Public reference data — needed on the registration form before the
    user has an account, so this is intentionally open (read-only).
    """
    queryset = College.objects.filter(is_active=True)
    serializer_class = CollegeSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend]
    search_fields = ["name", "code"]


class DepartmentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Department.objects.filter(is_active=True)
    serializer_class = DepartmentSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["college"]


class HostelViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Hostel.objects.filter(is_active=True)
    serializer_class = HostelSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["college", "hostel_type"]


class RoomViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Room.objects.filter(is_active=True)
    serializer_class = RoomSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["hostel"]
