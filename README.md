# Veyra · Car & bike rentals

Rent a car or bike from a local host across eight Indian cities. Follow a reservation from the first quote to the final payout.

![Django](https://img.shields.io/badge/Django-5.2-174536) ![DRF](https://img.shields.io/badge/Django_REST_Framework-3.16-982626) ![React](https://img.shields.io/badge/React-18-175974) ![Vite](https://img.shields.io/badge/Vite-6-514392) ![SQL](https://img.shields.io/badge/SQL-SQLite_·_MySQL_·_PostgreSQL-38536a)

**Live demo** · [Frontend](#deployment-notes) (deployment pending) · [API / Swagger](#deployment-notes) (deployment pending)

![Veyra desktop home with location and date search](docs/home.png)

## Features

- Search 50 demo vehicles by city, dates, price and specifications. Save favourites and compare rental terms.
- Get an itemised quote with hourly and daily rates, weekend pricing, extras, tax, discounts and deposit.
- Simulate payment approval or decline, download a PDF receipt, change dates and cancel with a calculated refund.
- List a vehicle with photos and documents, manage handovers, track payouts and reply to verified reviews.
- Review submissions and licence documents through staff tools. Track usage in the React dashboard.

**Portfolio simulation.** No payment credentials or funds are collected. Use fictional identity documents and data only.

## Local setup

Python 3.11+, Node 22.12+ and npm. In PowerShell from the root, use the following commands.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
cd backend
pip install -r requirements.txt
# On first setup only, generate local secrets without printing them.
python -c "import pathlib,secrets; p=pathlib.Path('.env.example'); open('.env','x').write(p.read_text().replace('SECRET_KEY=', 'SECRET_KEY='+secrets.token_urlsafe(60)).replace('DEMO_PASSWORD=', 'DEMO_PASSWORD='+secrets.token_urlsafe(18)))"
python manage.py migrate
python manage.py seed_demo
python manage.py runserver -6 [::1]:8001
```

In another terminal from the root, start the web client.

```powershell
cd frontend
npm ci
npm run dev
```

Open [Veyra](http://localhost:5173). Keep port 5173 free. Vite forwards /api and /media to Django. No frontend env file is needed with this proxy. The seed command is disabled when DEBUG is false.

Find the generated demo password in `backend/.env`. It applies to all accounts seeded on the first run. Keep it local.

| Account | Email | Password |
| --- | --- | --- |
| Staff | admin@veyra.test | `DEMO_PASSWORD` |
| Host | owner1@veyra.test through owner6@veyra.test | `DEMO_PASSWORD` |
| Driver | rider1@veyra.test through rider3@veyra.test | `DEMO_PASSWORD` |

Use rider1 to book the first BMW. Apply DRIVE10 at checkout. Use owner1 to mark pickup and completion, then return as the rider to leave a review. Thursday-to-Friday trips avoid the weekend surcharge. Try the simulated decline checkbox to exercise payment failure. The fourth listing requires approval.

For a new account, follow the verification link printed by runserver. Add a licence number and fictional upload. In [Django admin](http://localhost:8001/admin/), sign in as staff, select the user and run Approve licence. For new listings, upload three images and three demo documents. Review documents in Django admin and run Approve or Reject. The React /admin page also offers listing decisions.

## Project structure

```text
backend/
  accounts/ vehicles/ bookings/   identity, inventory and reservations
  payments/ reviews/             simulated settlement and feedback
  notifications/ support/        messaging, tickets and site content
  core/                          settings, API routes, tests and seed command
frontend/
  src/features/                  auth, vehicles, booking, owner and admin
  src/components/ lib/ styles/    shared UI, HTTP client and design tokens
  public/                        local photos and brand assets
docs/screenshots/                capture guide
.github/workflows/ci.yml         backend and frontend checks
```

## Architecture

```mermaid
flowchart LR
  A[React 18 + Router] --> B[TanStack Query + Axios]
  B -->|JWT + cookie refresh| C[Django 5 + DRF]
  C --> D[(SQLite / MySQL / PostgreSQL)]
  C --> E[Media and staff documents]
  C --> F[Console email]
  C --> G[ReportLab receipts]
```

```mermaid
erDiagram
 USER ||--o{ VEHICLE : hosts
 VEHICLE ||--o{ PHOTO : has
 USER ||--o{ BOOKING : reserves
 VEHICLE ||--o{ BOOKING : receives
 BOOKING ||--o{ PAYMENT : records
 BOOKING ||--o| PAYOUT : settles
 BOOKING ||--o| REVIEW : verifies
 BOOKING ||--o{ MESSAGE : contains
 USER ||--o{ NOTICE : receives
 USER ||--o{ TICKET : opens
```

Backend apps separate accounts, listings, bookings, payments, notifications, reviews and support. The client uses feature routes, local fonts, CSS tokens, React Hook Form, Zod, Framer Motion, DayPicker and Recharts.

## API overview

[Swagger](http://localhost:8001/api/docs/) · [schema](http://localhost:8001/api/schema/). Paths below use /api/v1/ and trailing slashes.

| Resource | Operations |
| --- | --- |
| auth/{register,login,logout,refresh,forgot,reset,verify} | POST session and email flows |
| me | GET profile, PATCH multipart documents or JSON changes |
| vehicles, vehicles/{id} | GET with start/end, kind, city or mine=1, POST multipart listing, PATCH or DELETE own |
| quote/{vehicle} | POST start, end, optional extras, promo, delivery and address |
| bookings | GET participant history, POST vehicle, times, terms, method and options |
| bookings/{id}/{action} | GET invoice, POST modify, cancel, message, review, reply, Confirmed, Rejected, Active or Completed |
| inbox, stats, content, newsletter | Notices and support, staff analytics, editorial content, subscriber capture |

### Product decisions

- IST trip inputs, INR integer amounts, two-hour minimum and 90-day maximum. Hourly charges cap at the day rate. Saturday and Sunday rental blocks add 15%. From seven days, apply a weekly rate or 10% off. Demo GST is 18%, delivery ₹500, refundable deposit added last. Commission defaults to 15%. These are illustrative business rules.
- Adjacent bookings may share a boundary. A vehicle row lock serializes reservations on PostgreSQL/MySQL. SQLite starts immediate write transactions. The server recalculates every checkout quote.
- Host controls pickup and return. Pending requests reserve the dates. Cancellation more than or exactly 24 hours ahead or while pending returns the full amount. Otherwise half the non-deposit amount is retained before pickup.
- Saved vehicles and text drafts are browser-local by account. Reattach files after reopening. Standard cancellation policy, daily availability with date exceptions, simple host edits, simulated payouts and console notifications. Demo fleet photos repeat across cities. Demo reviews and stories are fictional. The local photo catalogue uses Wikimedia Commons and an Unsplash Porsche photo. See backend/images.json for sources. Verify licensing, attribution and model years before publication.

## Checks

Run `python manage.py test` from backend with the venv active. From frontend run `npm ci`, `npm run lint` and `npm run build`. For browser tests, start both servers, install Edge and set `$env:DEMO_PASSWORD = (Get-Content ../backend/.env | Where-Object { $_ -like "DEMO_PASSWORD=*" }) -replace "^DEMO_PASSWORD=",""` in PowerShell. Run `node check.mjs`. Use node host-check.mjs for the wizard and approval test. The renter check creates a demo trip and cancels it, and saves four viewport captures at the root.

## Deployment notes

Deploy backend/ on Render or Railway. Install requirements plus psycopg[binary] for PostgreSQL or mysqlclient for MySQL. Set DEBUG=False, a random SECRET_KEY, ALLOWED_HOSTS (comma-separated), SITE (exact HTTPS frontend origin without trailing slash), DB_ENGINE=postgresql or mysql, DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT and COMMISSION. Configure EMAIL_BACKEND and provider settings for production. Run migrate and collectstatic --noinput, then gunicorn core.wsgi:application. WhiteNoise serves static assets. Mount persistent MEDIA_ROOT storage, serve only /media/photos/ publicly and keep /media/private/ behind staff authentication. Restrict file types and sizes at ingress. Enable HTTPS and secure proxy headers at the trusted edge.

Build frontend/ on Vercel or Netlify using npm ci and npm run build, output dist. Serve /api and /media via same-origin reverse proxy before the SPA fallback to index.html. VITE_API_URL defaults to /api/v1/. Use same-site HTTPS for refresh cookies. Configure the admin link for your backend domain. Leave DEMO_PASSWORD unset in production. Never publish seeded credentials or real personal data. This portfolio requires deployment-specific security, licensing and payment review before public use.

## Screenshots

[Capture guide and remaining views](docs/screenshots/README.md)

| Home | Browse | Checkout | Host desk |
| --- | --- | --- | --- |
| [Desktop](docs/home.png) · [Mobile](docs/mobile.png) | Add filter view | Add quote breakdown | Add payout view |

## Highlights for recruiters

A rental quote can go stale between browsing and payment. The transaction therefore locks the listing, rechecks interval overlap and recomputes the bill before recording payment. Keeping trip state on the server also makes it possible to enforce participant-only messages and one verified review per completed trip.


Dependency note — npm audit flagged react-router and react-router-dom. The suggested major upgrade to v7 requires migration testing. Review before public hosting. The development proxy uses IPv6 loopback because IPv4 loopback timed out on the build machine.

## License

[MIT](LICENSE) © 2026 Maddi Sathwik Reddy. Third-party photos retain their original licenses.
