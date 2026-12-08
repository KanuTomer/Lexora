# Lexora

Lexora is a study-material library for college classes. Students share notes, assignments, past papers and syllabi, organized by college, course, semester and subject. Moderators review new uploads before the class sees them.

**Live app:** [lexora-liard.vercel.app](https://lexora-liard.vercel.app)

![Student dashboard](docs/screenshots/dashboard.png)

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Author](#author)

## Features

**For students**

- A library for each subject. Files can be filtered by type (notes, assignments, test papers, syllabus) and sorted by date, downloads or rating. A download counts once per student per day.
- Uploads in PDF, PNG, JPG, DOCX, PPTX and ZIP formats, up to 10 MB, with drag and drop and a progress bar. The server checks each file's real content against its extension.
- In-browser preview of PDFs and images.
- Search across titles, subject names and codes, and contributors. Matches word prefixes, ranks title matches first and highlights the matched words. Results can be filtered by type, semester and subject, and the search box suggests files while you type.
- 1–5 star ratings and threaded comments on every file.
- Notifications when an upload is approved or rejected, when someone comments on your file, and when someone replies to your comment.
- Bookmarks, public profiles, and a moderator directory. The dashboard remembers the semester you last picked.
- Light and dark themes, and a layout that works on phones.

**For moderators**

- A review queue for uploads from new contributors, with approve, reject (with a reason) and delete actions. Uploads are never approved automatically: the queue shows how long each one has waited, and moderators get a reminder when an upload has waited more than a week.
- A queue of reported files.
- A stale-content queue for files older than a year.
- Upload privileges: a moderator can mark a contributor as trusted so their uploads publish without review. Contributors become trusted automatically after 3 approved uploads, if none of their files is reported and none was rejected in the last 30 days.

**For admins**

- Management of colleges, courses, semesters, subjects and users, including role changes.
- The moderation queues for every college.
- Bulk import of a college's academic structure from JSON. A dry-run preview shows what would be created, renamed or left unchanged before anything is written.
- An audit log of every admin, moderation and automated action, filterable by action and actor, and downloadable as CSV.
- Usage analytics: active users, sign-ups, uploads per day (in IST), downloads, top files and the busiest subjects.

**Accounts and security**

- Sign in with Google next to username and password. Google accounts count as verified, and a Google sign-in whose verified email matches an existing account signs into that account.
- Sessions in an httpOnly, SameSite=Lax cookie. The frontend never sees a token. Users can sign out every other device from their profile, and a new password (reset link or set by an admin) signs the account out everywhere.
- Email verification and password reset through [Resend](https://resend.com). Reset links are single-use and stored only as SHA-256 hashes.
- Tenant isolation: students only see their own college's subjects and files.
- Identical files are stored once (content-hash deduplication). Avatars must really be PNG, JPEG or WebP (checked by content).
- Rate limits on authentication routes, Helmet security headers, and enum-validated inputs.

## Screenshots

| | |
| --- | --- |
| ![Subject library](docs/screenshots/subject.png) | ![File details with ratings and comments](docs/screenshots/file-details.png) |
| **Subject library**: filter by type and sort; ratings, downloads and comment counts at a glance. | **File details**: metadata, ratings and threaded discussion. |
| ![Notifications](docs/screenshots/notifications.png) | ![Upload](docs/screenshots/upload.png) |
| **Notifications** for replies, comments and moderation decisions. | **Upload** with drag and drop, subject picker and format checks. |
| ![Moderation queue](docs/screenshots/moderation.png) | ![Admin overview](docs/screenshots/admin-overview.png) |
| **Moderation**: pending, reported and stale queues, plus upload privileges. | **Admin overview**: usage analytics and bulk import with preview. |

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Dashboard on a phone" width="300">
</p>

The screenshots use a fictional demo college.

## Architecture

```text
Browser (React SPA on Vercel)
   │   /api/*  ── Vercel rewrite (same origin, so the session cookie is first-party)
   ▼
Express API on Render ── Prisma ──► PostgreSQL on Neon
   │
   ├── Cloudinary (file and avatar storage, PDF page thumbnails)
   ├── Resend (verification and password-reset email)
   └── Google (ID-token checks for Google sign-in)

GitHub Actions: Newman smoke tests and integration tests, each against a throwaway
Postgres, and a daily maintenance call (stale-file flags, review reminders, trusted-uploader
promotion, cleanup).
```

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router 7, TanStack Query 5, Tailwind CSS 3, Vite 8, lucide-react |
| Backend | Node.js 22, Express 5, Prisma 7 (`@prisma/adapter-pg`), Multer, Helmet, express-rate-limit |
| Data | PostgreSQL 17 (Neon) with full-text search |
| Services | Cloudinary, Resend, Google Identity Services |
| Tooling | ESLint 9 (with the React Compiler rules), Node test runner with Supertest, Newman |

The backend is layered as routes → controllers → services → repositories, with files named `<area>.<layer>.js`. Every write by an admin, a moderator or the scheduler is recorded in the audit log.

## Getting started

### Prerequisites

- Node.js 22 or newer
- A PostgreSQL database. A free [Neon](https://neon.tech) project works, as does a local Postgres.
- A [Cloudinary](https://cloudinary.com) account for uploads
- Optionally, a [Resend](https://resend.com) API key for email
- Optionally, a Google Cloud OAuth Web client for Google sign-in, with your frontend origins (for example `http://localhost:5173`) as authorized JavaScript origins

### 1. Clone

```bash
git clone https://github.com/KanuTomer/Lexora.git
cd Lexora
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # then fill in the values (see Configuration)
npx prisma migrate deploy   # creates the schema
npm run seed                # optional: sample academic data
npm run dev                 # http://localhost:4000
```

### 3. Frontend

```bash
cd ../frontend
npm install
npm run dev                 # http://localhost:5173
```

The frontend always calls `/api`. In development, Vite proxies `/api` to `http://localhost:4000`. Set `API_PROXY_TARGET` in `frontend/.env` to point it somewhere else.

### 4. Create an admin

Sign up in the app, then promote your account:

```sql
UPDATE users SET role = 'admin', "uploadPrivilege" = 'trusted' WHERE username = 'your-username';
```

From the admin panel you can import your college's courses, semesters and subjects, and assign moderators.

## Configuration

Backend variables (`backend/.env`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Signs session tokens |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For uploads | File and avatar storage |
| `CLIENT_ORIGIN` | In production | Comma-separated frontend origins allowed by CORS (localhost:5173 is always allowed) |
| `RESEND_API_KEY`, `EMAIL_FROM` | No | Turns on email verification and password reset. Without them, verification is skipped and self-service password reset is off; admins can set a new password from the Users page. |
| `GOOGLE_CLIENT_ID` | No | OAuth Web client ID for Google sign-in. Leave unset to turn it off. The client secret is not used. |
| `APP_URL` | No | Frontend URL used in email links. Defaults to the first `CLIENT_ORIGIN`. |
| `TRUST_PROXY_HOPS` | No | Number of proxies in front of the API, used for client IPs in rate limits. Defaults to 2 (Vercel and Render). |
| `MAINTENANCE_TOKEN` | No | Shared secret for `POST /api/internal/maintenance`. Leave unset to disable the endpoint. |
| `PORT` | No | Defaults to 4000 |

Frontend variables (`frontend/.env`): `VITE_GOOGLE_CLIENT_ID` (the same client ID; the Google button is hidden without it) and `API_PROXY_TARGET` (development only).

## Testing

```bash
# Backend integration tests: the real app and database, with Cloudinary and email faked.
# Point this at a disposable database with the migrations applied; the tests leave rows behind.
cd backend
TEST_DATABASE_URL=postgres://... npm test

# Frontend lint and production build
cd ../frontend
npm run lint
npm run build
```

The integration suite covers:

- authentication, Google sign-in, cookie sessions, signing out other sessions, email verification and password reset;
- tenant isolation;
- the upload and moderation flow, the moderation rules, deduplication, file-format and avatar checks;
- ratings, comments and notifications;
- search, its filters and sorting by rating;
- download counting;
- import preview, the audit log and its CSV export, analytics and the maintenance endpoint.

GitHub Actions runs it on every push to `main` and on every pull request, against a throwaway Postgres container. The Newman smoke collection in `tests/` runs the same way, against an API started from the commit; afterwards CI only checks that the deployed API answers its health check. To run it yourself, start the API and run `npx newman run tests/collection.json --env-var "baseUrl=http://localhost:4000/api"`.

## Deployment

| Part | Host | Notes |
| --- | --- | --- |
| Frontend | Vercel | `frontend/vercel.json` rewrites `/api/*` to the Render API and falls back to `index.html` for client-side routes. |
| API | Render | Root directory `backend`. The build runs `npm install && npx prisma generate && npx prisma migrate deploy`; the start command is `npm start`. |
| Database | Neon | Use branches for previews and test runs. |
| Scheduled jobs | GitHub Actions | `maintenance.yml` calls the maintenance endpoint daily at 03:00 UTC (08:30 IST). It needs the `MAINTENANCE_TOKEN` secret. |

## Project structure

```text
backend/
  prisma/              schema, migrations, seed
  src/
    routes/            Express routers, one per area
    controllers/       request and response handling
    services/          business logic (files, moderation, accounts, community, admin)
    repositories/      Prisma queries shared between services
    middleware/        auth, uploads, rate limits, errors
    utils/             HTTP errors, pagination, sessions, file formats
  test/                integration tests
frontend/
  src/
    pages/             routed screens (admin screens under pages/admin)
    components/        shared UI, file list and detail components
    context/           auth and academic selection
    services/api.js    API client
docs/screenshots/      images used in this README
tests/                 Newman smoke collection (runs against a local API)
```

## Author

Kanu Tomer: [GitHub](https://github.com/KanuTomer) · [LinkedIn](https://www.linkedin.com/in/kanu-tomer/) · [YouTube](https://www.youtube.com/@adeadkid)
