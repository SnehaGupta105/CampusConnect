from django.core.management.base import BaseCommand

from apps.accounts.models import User
from apps.notifications.services import generate_event_reminders


class Command(BaseCommand):
    help = "Create due event reminders for everyone registered. Safe to run every few minutes from cron / Task Scheduler."

    def handle(self, *args, **options):
        n = 0
        for user in User.objects.filter(is_active=True, event_registrations__status="registered").distinct():
            generate_event_reminders(user)
            n += 1
        self.stdout.write(f"Checked reminders for {n} user(s).")
