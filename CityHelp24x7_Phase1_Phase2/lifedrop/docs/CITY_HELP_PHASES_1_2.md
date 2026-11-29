# City Help 24x7 — Phase 1 + Phase 2 guide

## What is built
**Phase 1 – Blood Service**: unified account (USER / ADMIN, optional donor profile), city selector, new Home screen, Requests hub
("I Requested" / "I Can Help"), donor onboarding, hospitals + blood banks directory (information only), SOS centre tab.

**Phase 2 – Service Providers** (ON by default; the app is services-first. Turn off with `FEATURE_SERVICES=false`): categories, provider registration with admin verification,
discovery (filters + sort, phone/address hidden), bookings (PENDING → ACCEPTED/REJECTED/CANCELLED/EXPIRED, ACCEPTED → COMPLETED/CANCELLED),
privacy shield, reviews, reports (3 reports auto-suspend), 5-pending-booking cap, 48 h expiry scheduler, in-app + push notifications.

Phases 3–6 (Directory, News, Jobs, Buy & Sell) are only feature flags for now: `FEATURE_DIRECTORY`, `FEATURE_NEWS`, `FEATURE_JOBS`, `FEATURE_BUYSELL`.

## Environment variables
| Variable | Default | Purpose |
|---|---|---|
| `FEATURE_SERVICES` | true | Phase 2 services. Set `false` to fall back to the blood-only app (API answers 404, app shows the Phase 1 tabs and Home) |
| `FACILITIES_SEED_SAMPLE` | false (true in `dev`) | Seeds sample hospitals / blood banks. They are named "Sample ..." |
| (dev profile only) | — | Seeds 6 VERIFIED "Sample ..." service providers (linked to donor3–donor8) so Home has demo data |
| `ADMIN_BOOTSTRAP_EMAIL` | empty | Existing user with this email becomes ADMIN on startup |

Admins can never self-register. Register normally, set `ADMIN_BOOTSTRAP_EMAIL`, restart the backend.

## Run
```powershell
cd backend
.\mvnw.cmd test                      # run all tests first
$env:SPRING_PROFILES_ACTIVE="dev"; .\mvnw.cmd spring-boot:run
cd ..\mobile; npm install; npx expo start
```

## Phase 2 API (all need a Bearer token)
| Method + path | Who | Notes |
|---|---|---|
| GET `/api/services/categories` | any | 12 seeded categories, first 6 featured |
| GET `/api/services/providers` | any | `categoryId, cityId, lat, lng, radiusKm, q, minRating, sort=rating\|distance\|price, page, size` |
| GET `/api/services/providers/{id}` | any | phone/address only after an ACCEPTED booking (or owner) |
| GET `/api/services/providers/{id}/reviews` | any | |
| POST `/api/services/providers/{id}/report` | any | `{reason}` — 3 distinct reports suspend |
| POST `/api/services/providers` | any | register, starts PENDING |
| GET/PUT `/api/services/providers/me` | provider | edit; a rejected profile returns to PENDING |
| PUT `/api/services/providers/me/availability` | provider | `{available}` |
| POST `/api/services/bookings` | customer | `{providerId, scheduledAt, description, address}` |
| GET `/api/services/bookings/mine` / `/provider` / `/{id}` | party | |
| PUT `/api/services/bookings/{id}/accept\|reject\|cancel\|complete` | see rules | |
| POST `/api/services/bookings/{id}/review` | customer | `{rating 1-5, comment}` after COMPLETED, once |
| GET `/api/admin/services/providers?status=` | admin | |
| PUT `/api/admin/services/providers/{id}/verify\|reject\|suspend\|reinstate` | admin | `{reason}` for reject/suspend |

## Manual QA checklist
1. Register 2 users. Promote one to admin via `ADMIN_BOOTSTRAP_EMAIL`.
2. User A: Profile → Service provider → Register. Status shows "under review".
3. Admin: `PUT /api/admin/services/providers/{id}/verify` (Swagger). User A gets a notification.
4. User B: Services tab → pick category → provider card shows no phone → Book Now → request sent.
5. User A: Bookings → Received → Accept. User B now sees phone + address; before that they were hidden.
6. User A: Mark Completed. User B: rate 1–5. Provider rating updates.
7. User B creates 6 pending bookings with different providers: the 6th is refused.
8. Turn `FEATURE_SERVICES=false`: tabs disappear, `/api/services/**` returns 404, blood flows still work.
9. Old DONOR / RECIPIENT accounts still log in and work.

## Known limits
- The Java backend was syntax-checked but NOT compiled or run in the build environment: run `.\mvnw.cmd test` before shipping.
- Admin panel for provider verification is API-only (Swagger) for now; a web admin page can be added later.
- Sample facilities are placeholders. Replace them with real data via `/api/admin/facilities`.

## Security & admin hardening (Nov 2026)

- **Login lockout:** 5 wrong passwords lock an email for 15 min (`app.login.*`); max 30 login attempts per IP per 10 min.
- **Forgot password:** `POST /api/auth/password/forgot` then `POST /api/auth/password/reset` (6-digit email code).
- **Sessions:** JWT lasts 30 days but is revocable. `token_version` is bumped on password change/reset,
  `POST /api/users/me/logout-all`, admin block and account deletion, killing every older token.
- **Admin console:** web `/admin` (overview, provider verification, users block/unblock, blood requests, reports),
  API `/api/admin/**` (ADMIN only).
- **Booking chat:** `GET|POST /api/services/bookings/{id}/messages`, customer and provider only, while ACCEPTED (read-only after COMPLETED).
- **Donor reminder:** daily 10:00 IST push "you can donate again" 90 days after the last donation.
- Errors never leak internals to clients; bad JSON/params return 400.

### Render environment variables (production)

| Variable | Needed | Notes |
|---|---|---|
| `JWT_SECRET` | yes | 32+ random characters |
| `DB_URL`, `DB_USER`, `DB_PASS` | yes | PostgreSQL |
| `OTP_PEPPER` | recommended | random string; falls back to `JWT_SECRET` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | for OTP / forgot password | e.g. Gmail SMTP with an app password, or Brevo |
| `CORS_ALLOWED_ORIGINS` | for the website | comma-separated site URLs |
| `ADMIN_BOOTSTRAP_EMAIL` | once | email of an already-registered user to make admin |
| `LAUNCH_CITIES` | optional | active cities, comma-separated. Default `Raigarh`; e.g. `Raigarh,Raipur` to expand, `ALL` for every city |

Keep-alive on the free plan: add an UptimeRobot (free) HTTP monitor on `https://<service>.onrender.com/api/health` every 5 minutes.

## Launch: Raigarh only, with the Raigarh City Directory

- **City:** only **Raigarh** (21.8974 N, 83.3950 E) is active. The other top Chhattisgarh cities (Raipur, Bilaspur,
  Durg, Ambikapur, Bhilai, Korba, Rajnandgaon, Jagdalpur) are created but inactive. Open them later with `LAUNCH_CITIES`.
- **No demo data:** the demo users, sample providers and sample hospitals were removed. The local dev profile now uses a
  file database (`backend/data/`, git-ignored). To get a local admin, register, then restart with
  `ADMIN_BOOTSTRAP_EMAIL=<that email>`.
- **City Directory (Phase 3, `FEATURE_DIRECTORY`, on by default):** 349 real Raigarh listings in 48 categories
  (110 categories in total) from the city directory Excel sheets. They are cleaned and de-duplicated into
  `backend/src/main/resources/directory/raigarh.json` and imported on first start. Hospitals are also added to the
  Hospitals list.
  - API: `GET /api/directory/categories` (public), `GET /api/directory/listings?categoryId=&q=` (signed-in),
    admin `GET|POST|PUT /api/admin/directory/listings`, `PUT .../{id}/hide|show`.
  - App: Home "Raigarh City Directory" section and Directory screen (Call / WhatsApp). Web: `/directory`, plus a
    Directory tab in `/admin`.
  - The sheets date from 2015, so listings start unverified ("call to confirm"). Admins tick *verified* after confirming.
