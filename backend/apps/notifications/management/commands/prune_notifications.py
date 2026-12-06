from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.notifications.models import Notification


class Command(BaseCommand):
    help = "Delete READ notifications older than N days (default 90). Unread ones are kept."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=90)

    def handle(self, *args, days, **options):
        n, _ = Notification.objects.filter(is_read=True, created_at__lt=timezone.now() - timedelta(days=days)).delete()
        self.stdout.write(f"Deleted {n} old read notification(s).")
