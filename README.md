# TicketFlow — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built for the Incubyte TDD Kata: a
RESTful Node.js/TypeScript API, a React single-page application, and a
test-first development process.

| | |
|---|---|
| **Backend** | Node.js 20+, Express 5, TypeScript, Prisma ORM, **SQLite** (file-backed), JWT auth |
| **Frontend** | React 18 (SPA), Vite, Tailwind CSS v4, React Router |
| **Testing** | Vitest + Supertest (73 API tests, 97.6% statement coverage) |
| **Process** | TDD (red-green-refactor, see the commit history), conventional commits, AI co-authored commits |

![Dashboard](docs/screenshots/02-home.png)

## Screenshots

| Login | Dashboard & search |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-home.png) |

| Booking modal | My Bookings | Admin: manage events |
|---|---|---|
| ![Booking](docs/screenshots/03-booking-modal.png) | ![Bookings](docs/screenshots/04-my-bookings.png) | ![Admin](docs/screenshots/05-admin.png) |

---

## Table of contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Running locally](#running-locally)
4. [Demo accounts & seed data](#demo-accounts--seed-data)
5. [API reference](#api-reference)
6. [Business rules](#business-rules)
7. [Testing & TDD](#testing--tdd)
8. [Design decisions](#design-decisions)
9. [My AI Usage](#my-ai-usage)
10. [Project structure](#project-structure)

## Features

**For everyone (signed in)**
- Browse all upcoming events (concerts, conferences, sports, theatre), sorted chronologically.
- Search and filter by name, venue, category, date range and price range.
- Book 1..N tickets for an event; the Book button is disabled for sold-out or already-started events.
- My Bookings page: see every booking with status and total price; cancel any confirmed booking until the event starts.

**For admins**
- Create, update and delete events (unique event codes enforced).
- Top up seat inventory with the "Add seats" action.

**Platform**
- Token-based auth (JWT, 7 day expiry), bcrypt password hashing.
- Role-based access (`user` / `admin`) enforced by middleware.
- Race-free seat allocation via conditional SQL updates inside a transaction.
- Centralised zod validation and a consistent `{ error: { message } }` error envelope.

## Architecture

```
browser
  │  relative URLs, same origin
  ▼
React SPA (Vite dev server / static build)         :3000
  │  /api/* proxied to the API
  ▼
Express 5 REST API (Express + TypeScript)          :4001
  │  Prisma ORM
  ▼
SQLite database (prisma/dev.db — file-backed, not in-memory)
```

- **Why SQLite?** The kata forbids in-memory databases and asks for a real one.
  SQLite is file-backed, zero-configuration and fully supported by Prisma, which
  keeps the review experience frictionless. Swapping to PostgreSQL is a
  one-line `datasource` change in `prisma/schema.prisma`.
- **Money** is stored as **integer cents** (`priceCents`, `totalCents`) to avoid
  floating-point bugs; the API converts to decimal numbers for clients.
- The frontend speaks only to same-origin `/api/*` URLs; the Vite dev server
  proxies them, so there are no CORS concerns during development.

## Running locally

**Prerequisites:** Node.js ≥ 20 and npm. That is all — the database is a file.

```bash
# 1. Clone and install both packages
npm run install:all          # or: (cd backend && npm i) && (cd frontend && npm i)

# 2. Configure the API (optional — sane dev defaults are baked in)
cp backend/.env.example backend/.env

# 3. Create the database (applies committed Prisma migrations) and seed it
npm run db:migrate           # prisma migrate deploy
npm run db:seed               # demo accounts + 8 events + 1 sample booking

# 4. Start both servers (concurrently)
npm run dev
#   backend  → http://localhost:4001  (health: GET /health)
#   frontend → http://localhost:3000  (open this in your browser)
```

Useful scripts (all runnable from the repo root or inside `backend/` / `frontend/`):

| Command | What it does |
|---|---|
| `npm test` | Run the 73-test backend suite |
| `npm run test:coverage` | Suite + V8 coverage report (see [`test-report.md`](test-report.md)) |
| `npm run db:seed` | Re-seed demo data (wipes bookings/events, keeps users) |
| `cd frontend && npm run build` | Production build of the SPA (`dist/`) |
| `cd backend && npm run build && npm start` | Production build of the API (`dist/`) |

## Demo accounts & seed data

| Role | Email | Password |
|---|---|---|
| Admin | `admin@ticketflow.dev` | `Admin@123` |
| User | `user@ticketflow.dev` | `User@123` |

The seed creates 8 events across all categories, including two special states —
*Startup Pitch Marathon* (only 3 seats left) and *Margazhi Classical Evening*
(sold out) — plus one already-archived past event (**Retro Rock Rewind**) that is
never listed and can never be booked, demonstrating the "no past events" rule.
The demo user starts with one confirmed booking (2 tickets for *Hamlet*).

## API reference

Base URL: `/api` — every `/events` and `/bookings` route requires an
`Authorization: Bearer <token>` header (as the kata requires them to be
protected). Standard errors: `{ "error": { "message": "..." } }`.

| Method & path | Access | Body / query | Notes |
|---|---|---|---|
| `POST /api/auth/register` | public | `{ name, email, password }` | 201 `{ token, user }`; duplicate email → 409 |
| `POST /api/auth/login` | public | `{ email, password }` | 200 `{ token, user }`; bad credentials → 401 |
| `GET /api/events` | user | — | All upcoming events, chronological |
| `GET /api/events/search` | user | `name, venue, category, dateFrom, dateTo, minPrice, maxPrice` | All filters combinable, always upcoming-only |
| `POST /api/events` | **admin** | `{ eventCode, name, venue, category, dateTime, price, seatsAvailable }` | 201; duplicate event code → 409 |
| `PUT /api/events/:id` | **admin** | any subset of the create body | 200; stealing another event's code → 409 |
| `DELETE /api/events/:id` | **admin** | — | 204; 409 while confirmed bookings exist |
| `POST /api/events/:id/book` | user | `{ "tickets": 2 }` | 201 booking; seats decrease atomically |
| `POST /api/events/:id/add-seats` | **admin** | `{ "seats": 50 }` | 200 updated event |
| `GET /api/bookings/me` | user | — | Caller's bookings, newest first, with event details |
| `POST /api/bookings/:id/cancel` | owner | — | 200; cancelled booking + seats restored |
| `GET /health` | public | — | Liveness probe |

## Business rules

Every rule from the kata is enforced in the service layer and pinned by tests:

| Rule | Enforcement | Tests |
|---|---|---|
| Unique event code | Pre-check + unique index (P2002 → 409 naming the code); an event may keep its own code on update | events (create + update) |
| Ticket count: whole number ≥ 1 and ≤ seats available | zod schema + conditional SQL update; rejected requests never change seats; boundary case (exactly the remaining seats) covered | bookings |
| No past events | Booking & cancellation reject `dateTime <= now`; list/search only ever return future events | bookings, events |
| Booking record | Stores user, event, tickets, total price (price at booking time × tickets), timestamp, status | bookings |
| Cancellation | Owner-only (403 otherwise), before start only (400 after), double-cancel → 409, tickets returned to the event | bookings |
| Sold-out events | Cannot book (clear message with remaining seats); Book button disabled in the UI | bookings + UI |

## Testing & TDD

The backend was developed strictly test-first: each cycle commits the **RED**
(failing) tests before the **GREEN** implementation — `git log --oneline` shows
the full red-green-refactor narrative, e.g.:

```
8fdf7d4 test: Add failing tests for registration and login (RED)
a8b7f1b feat: Implement auth module with JWT registration and login (GREEN)
```

- **73 API-level tests** (Supertest against the real Express app) covering
  auth, events, bookings, validation, permissions and every business rule.
- The test database is a **file-backed SQLite** database (`prisma/test.db`)
  re-provisioned per run and truncated between tests — the same engine
  production uses, never an in-memory stand-in.
- `npm run test:coverage` reproduces the results in
  [`test-report.md`](test-report.md): **97.63% statements, 85.81% branches**.

## Design decisions

- **Money as integer cents** — classic answer to floating-point currency bugs.
- **Conditional update for seat allocation** — `UPDATE ... WHERE seatsAvailable >= tickets`
  inside a transaction makes overbooking impossible under concurrency without
  table locks or serializable isolation.
- **Events are protected** — the kata lists all `/events` routes as protected,
  so anonymous visitors see a friendly sign-in panel rather than the catalogue.
- **Delete protection** — events with confirmed bookings cannot be deleted
  (409 with a clear message); all-cancelled events delete cleanly.
- **Past events** — admins may create events with past dates (archive use
  case); they simply never appear in list/search and can never be booked.
- **Search is upcoming-only** — browsing exists to book, so search filters
  operate within future events by design.
- **No user enumeration** — login returns the same 401 for unknown email and
  wrong password.
- **JWT in localStorage** — keeps the SPA stateless and simple for this kata;
  for a hardened production deployment prefer httpOnly cookies + CSRF
  protection (documented as a trade-off, not an oversight).
- **Category list** — the four categories from the kata (`concert, conference,
  sports, theatre`) are enforced as a closed set so the UI dropdown and search
  stay consistent.

## My AI Usage

As required by the assessment, here is a transparent account of how AI tools
were used to build this project.

### Which tools

- **Z.ai GLM (an AI assistant based on the GLM model)** — the primary tool,
  used through an interactive agent session with file-system and shell access.
- Headless browser automation (agent-browser CLI, driven by the AI assistant)
  to click through the running UI and capture the screenshots above.

### How it was used

- **TDD planning:** walked the assessment PDF line by line and turned every
  requirement into a named test case *before* any implementation existed (the
  `test: ... (RED)` commits), then asked for the smallest implementation to
  make the suite pass (the `feat: ... (GREEN)` commits).
- **Scaffolding & boilerplate:** generated the Express/Prisma/Vite/React
  toolchains, configs and module skeletons.
- **Pair-programming on the tricky parts:** the atomic
  `updateMany + where seatsAvailable >= tickets` pattern for race-free seat
  allocation, the money-as-integer-cents conversion, and Express 5 quirks
  (e.g. `req.query` becoming a getter) were all designed in the conversation
  and then verified against the tests.
- **Debugging:** when the search suite unexpectedly returned 400s, the failing
  tests pinpointed a zod `optional()` bug in the query-preprocessing helper.
- **Documentation:** this README, the commit messages, and the test report.

### Reflection

AI shifted my role from typing every line to **reviewing, steering and
verifying**: the red-green rhythm kept the generated code honest because
nothing shipped unless the pre-written tests passed, and the strict `tsc` pass
caught type issues the test runner happily tolerated. The biggest wins were
speed on boilerplate and a thinking partner for edge cases (double-cancel,
price changes after booking, concurrent overbooking) that would otherwise be
easy to miss; the biggest risk is over-trusting plausible-looking code, which
is exactly why the suite demands 73 proofs before anything counts as done.
The complete, unabridged chat transcript of this build session is exported in
[`prompts/`](prompts/).

## Project structure

```
├── backend/                  # Express 5 + TypeScript REST API
│   ├── prisma/
│   │   ├── schema.prisma     # User / Event / Booking models
│   │   ├── migrations/       # committed SQLite migrations
│   │   └── seed.ts           # demo accounts + event catalogue
│   ├── src/
│   │   ├── config/env.ts     # validated environment configuration
│   │   ├── lib/              # prisma client, jwt, bcrypt, http errors
│   │   ├── middleware/       # requireAuth / requireAdmin / zod validate / errors
│   │   ├── modules/          # auth, events, bookings (routes → controller → service)
│   │   └── routes/index.ts   # /api router mount
│   └── tests/                # 73 Vitest + Supertest cases (4 files)
├── frontend/                 # React 18 + Vite + Tailwind SPA
│   └── src/
│       ├── api/client.ts     # fetch wrapper + typed endpoint functions
│       ├── context/          # AuthContext, ToastContext
│       ├── components/       # Navbar, EventCard, BookingModal, Modal, ConfirmDialog
│       └── pages/            # Home, Login, Register, MyBookings, AdminEvents
├── docs/screenshots/         # the five screenshots embedded above
├── prompts/                  # AI chat history (assessment requirement)
├── test-report.md            # generated test + coverage report
└── package.json              # root scripts (install:all, dev, test, db:seed)
```

---

Built for the Incubyte assessment. Fresh repository; its first commit postdates
the assessment date, and the full git history narrates the red-green-refactor
journey.
