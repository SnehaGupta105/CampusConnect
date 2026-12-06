# Testing CampusConnect

These are end-to-end scripts, not a unit-test suite. They create users and
data, so they refuse to run unless the backend is pointed at a **throwaway
SQLite database**. Never run them against your real PostgreSQL database.

## Backend API checks (Phases 5–8)

```powershell
cd backend
venv\Scripts\activate
$env:DB_ENGINE="django.db.backends.sqlite3"
$env:DB_NAME="test_db.sqlite3"
python manage.py migrate
python scripts\e2e\e2e_queues.py          # Digital Queue: 46 checks
del test_db.sqlite3; python manage.py migrate
python scripts\e2e\e2e_accessbridge.py    # AccessBridge: 45 checks
del test_db.sqlite3; python manage.py migrate
python scripts\e2e\e2e_campus_life.py     # Announcements, Events, Hostel, Mess: ~140 checks
del test_db.sqlite3; python manage.py migrate
python scripts\e2e\e2e_ai.py              # AI features (Phase 7): 79 checks
del test_db.sqlite3; python manage.py migrate
python scripts\e2e\e2e_notifications.py   # Notifications (Phase 8): 79 checks
del test_db.sqlite3; python manage.py migrate
python scripts\e2e\e2e_admin.py           # Admin, analytics, reports, dashboards (Phase 8): 97 checks
```
Each script needs a fresh database (delete `test_db.sqlite3` and re-run
`migrate` between them) because they create users with fixed emails.

## UI smoke test (real pages in jsdom against the real backend)

Terminal 1 — backend on a fresh throwaway DB:
```powershell
cd backend
$env:DB_ENGINE="django.db.backends.sqlite3"
$env:DB_NAME="test_db.sqlite3"
del test_db.sqlite3; python manage.py migrate
python scripts\e2e\seed_ui.py
python manage.py runserver 127.0.0.1:8000
```
Terminal 2:
```powershell
cd frontend
npm install
npm run test:ui
```
It renders the Queue and AccessBridge pages, clicks through taking a token,
calling it as staff, being served and leaving feedback, and checks the
AccessBridge answers and deep links. Expected last line:
`ALL UI SMOKE CHECKS PASSED`.

Phase 6 has its own seed and suite (Announcements, Events, Hostel, Mess — 46 checks,
including which sidebar items each role sees). Use a fresh database again:
```powershell
python scripts\e2e\seed_ui_campus_life.py   # instead of seed_ui.py, then run the server
npm run test:ui:campus-life                  # in the frontend folder
```
Expected last line: `ALL CAMPUS-LIFE UI CHECKS PASSED`.

Phase 7 (AI features) — seed with `seed_ui_ai.py` on a fresh database, then:
```powershell
npm run test:ui:ai     # 23 checks: live complaint suggestions, search, match explanations, insights
```
Expected last line: `ALL AI UI CHECKS PASSED`.

Phase 8 (notifications + administration) — seed with `seed_ui_admin.py` on a fresh database, then:
```powershell
npm run test:ui:admin  # 51 checks: bell/toasts/preferences, real dashboards, admin overview, users, verifications, manage, reports, audit
```
Expected last line: `ALL ADMIN UI CHECKS PASSED`. This suite waits about 20 seconds on purpose: it checks that a
new notification pops a toast on the next poll.

It is not a browser: it can't judge layout, colours or dark mode, so still
click through the app yourself.
