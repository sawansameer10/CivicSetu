# CivicSetu — Civic Issue Reporting & Resolution Portal

> Connecting Citizens. Building Better Cities.

CivicSetu is a full-stack civic issue reporting and municipal resolution platform built with React, TypeScript, Tailwind CSS, Express.js, Mongoose (MongoDB Atlas), Leaflet/OpenStreetMap, Recharts, and the Google Gemini API.

## Architecture Overview

- **Frontend (`src/`)**: React 19 SPA with responsive sidebar portal, public landing page, multi-step complaint intake wizard, interactive OpenStreetMap maps (Leaflet), live Recharts analytics, notifications dropdown/history, and light/dark mode support.
- **Backend (`server.ts`, `server/`)**: Modular Express.js REST API implementing JWT + HttpOnly cookie authentication, `bcryptjs` password hashing, role-based authorization (`citizen`, `staff`, `admin`), rate limiting, CORS allowlisting, input sanitization, and centralized error handling.
- **Database (`server/models/mongooseModels.ts`, `server/services/dataStore.ts`)**: Complete Mongoose schemas and indexes for `User`, `Complaint`, `Department`, `Notification`, `Feedback`, `ComplaintHistory`, and `ContactMessage`.
  - When `MONGODB_URI` is configured, CivicSetu connects directly to **MongoDB Atlas** and seeds demo data automatically if empty.
  - When `MONGODB_URI` is omitted (e.g., instant preview environment), CivicSetu automatically uses a persistent local JSON datastore (`server/data/civicsetu-store.json`) implementing the same repository contract so every workflow works out of the box.
- **AI Triage (`server/services/geminiService.ts`)**: Uses `@google/genai` (`ai.interactions.create` with `gemini-helium` and structured JSON output) purely on the backend for category routing, department suggestion, urgency estimation, spam assessment, duplicate detection, and summary generation—with a deterministic rule-based fallback when `GEMINI_API_KEY` is unavailable.

## Environment Variables

Configure variables in `.env` (see `.env.example`):

- `GEMINI_API_KEY` — Google Gemini API key (server-side only).
- `MONGODB_URI` — MongoDB Atlas connection string (optional for local preview; required for MongoDB Atlas deployment).
- `JWT_SECRET` — Signing secret for JWT sessions (optional in dev; recommended in production).
- `APP_URL` — Public URL of your deployed CivicSetu instance.
- `CORS_ORIGIN` — Optional comma-separated list of allowed frontend origins.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — Optional Cloudinary storage config.

## Running Locally

```bash
npm install
npm run dev
```

The unified Express + Vite server listens on `http://localhost:3000`.

### Unit Tests

```bash
npm test
```

### Seed MongoDB Atlas Directly

```bash
MONGODB_URI="your_mongodb_atlas_uri" npx tsx server/scripts/seed.ts
```

## Development Demo Accounts

Clearly labeled for local/demo evaluation only (default password: `CivicSetu@2026`, override with `DEMO_SEED_PASSWORD`):

- **Citizen**: `aarav.patel@demo.in`
- **Department Staff (Roads)**: `roads.staff@civicsetu.gov.in`
- **Administrator**: `admin@civicsetu.gov.in`

## Key API Endpoints

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/forgot-password`
- **Public**: `GET /api/public/stats`, `GET /api/public/map`, `POST /api/contact`, `GET /api/health`
- **Complaints**: `POST /api/complaints`, `GET /api/complaints`, `GET /api/complaints/:id`, `PATCH /api/complaints/:id/status`, `PATCH /api/complaints/:id/assign`, `POST /api/complaints/:id/remarks`, `DELETE /api/complaints/:id`
- **Departments**: `GET /api/departments`, `POST /api/departments`, `PATCH /api/departments/:id`, `DELETE /api/departments/:id`
- **Staff**: `GET /api/users/staff`, `POST /api/users/staff`, `PATCH /api/users/staff/:id`
- **AI**: `POST /api/ai/classify`, `POST /api/ai/summarize/:id`
- **Feedback**: `POST /api/feedback`, `GET /api/feedback`
- **Notifications**: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **Analytics**: `GET /api/analytics/overview`, `GET /api/analytics/categories`, `GET /api/analytics/departments`, `GET /api/analytics/trends`, `GET /api/analytics/areas`

## Deployment

```bash
npm run build
NODE_ENV=production npm start
```
