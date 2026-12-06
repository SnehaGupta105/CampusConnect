# Phase 8: notifications and administration

## Notifications
Every notification is created by the server at the moment something happens, stored per person, and
shown in the bell, the dropdown and `/notifications`.

| Who is told | When | Priority |
|---|---|---|
| Complaint reporter / assignee | status changes, assignment, "is it really fixed?" and re-opens | normal; **high** when resolved or re-opened |
| Lost & found: both sides | a possible match is found (once per pair) | high for the loser, normal for the finder |
| Finder / claimant | claim filed, decided, handover confirmed | high |
| Donor / requester, food sharer / requester | request, approval, decline, collected | normal / high |
| Compatible available blood donors | **urgent or emergency** requests only (never who asked or why) | high / **urgent** |
| Blood requester / donor | donor responds, offer confirmed | high |
| Queue | "it's your turn" (urgent), "almost your turn" for the next two, skipped, recalled | urgent / high |
| Everyone an announcement targets | the same audience the "reaches N people" preview showed; emergency = urgent; hostel and mess notices have their own types | normal / high (pinned) / urgent |
| Event registrants | registered, waitlisted, promoted from the waitlist, cancelled, reminders 24 h and 1 h before | normal / high |
| Hostel wardens / students | new leave or room request; the decision | normal / high |
| Student | mess response to a complaint; reply to a support request | high |
| Support office | new support request (**never** says who sent an anonymous one) | normal |
| Administrators / applicants | a staff account awaits verification; the decision | normal / high |

**Preferences** (Settings or the notifications page): in-app and email, separately for *my requests* and
*campus news*. Emergencies and account notices always arrive in the app. Email is sent only for
personal updates the person opted into — never for broadcasts (that needs a background worker, Phase 9).

**How "real time" works:** the app polls the unread count every 20 seconds and pops a toast for each
new high/urgent notification. Reminders are created lazily when you open the app, and
`python manage.py send_event_reminders` does the same for everyone if you schedule it (cron / Windows
Task Scheduler, every 5–10 minutes). `python manage.py prune_notifications --days 90` removes old
*read* notifications. True push (WebSockets) is Phase 9.

A notification failure can never break the action that triggered it; it is logged and skipped.

## Administration (`/admin`, administrators only, own college only)
* **Overview** — the ten KPIs from the brief and seven charts (complaint trend, categories, queue usage by
  hour, donation activity, food sharing, sign-ups, busiest offices). Every chart has a plain-text summary.
* **Insights** — the Phase 7 generated findings.
* **Users** — search and filter; deactivate (with a reason) or reactivate. Deactivation signs the person
  out everywhere immediately. You can't deactivate yourself, a platform superuser, or the last administrator.
* **Verifications** — approve or reject staff accounts (a rejection needs a reason).
* **Manage** — departments, hostels (with bulk room entry), queues and college details. Things with people or
  history in them can be deactivated but not deleted.
* **Reports** — CSV for complaints, users (no phone numbers), donations, mess food waste, queue tokens and
  lost & found, with an optional date range. Cells starting with `= + - @` are neutralised so a spreadsheet
  can't run them as formulas.
* **Audit log** — who did what to whom and when: deactivations, verifications, management changes,
  announcement removals, event cancellations, queue pauses and every report export.

The dashboards for every role now use real data (`/api/analytics/dashboard/`): your open complaints and live
queue token, role statistics, and suggestions computed from live queue waits, open issues, available items
and upcoming events.
