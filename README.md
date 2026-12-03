# TribeX

**TribeX** is a hyper-local social activity and micro-meetup web application built with **React**, **TypeScript**, **TanStack Start**, **Tailwind CSS**, and **Supabase**, designed to help people discover nearby plans within 15 km or join virtual sessions around shared interests.

---

## Overview

TribeX connects people for spontaneous local plans (sports, study sessions, coworking, creative meetups, board games, wellness, and more) as well as online activities. Users can host plans, manage join requests, chat with their squad in real time, split shared expenses, and use built-in safety and reliability tools.

### Key Objectives

- **Hyper-local discovery:** Surface nearby in-person plans using spatial distance filtering (`15 km` default radius) alongside virtual/online plans.
- **Frictionless participation:** Support passwordless 6-digit Email OTP sign-in/sign-up and Google OAuth, followed by category onboarding.
- **End-to-end meetup coordination:** Combine plan creation, request approvals, real-time squad chat, expense splitting, safety check-ins, and post-meetup reliability ratings in one web experience.
- **Production-ready SSR & serverless web delivery:** Ship fast initial renders and server API endpoints via TanStack Start, Vite, Nitro, and Netlify.

---

## Major Features

- **Activity Discovery & Filtering (`/`):** Browse nearby and virtual activities with category filters (30 categories across 5 groups: _Sports & Outdoor_, _Education & Skills_, _Tech & Creative_, _Games & Entertainment_, _Wellness_), venue amenity tags (`WiFi`, `Power Outlets`, `Quiet Zone`, `Cafe / Snacks`), distance/city filtering, and keyword search.
- **Authentication (`/auth`):**
  - 6-digit passwordless Email OTP flow (`/api/otp/request` and `/api/otp/verify`) backed by Supabase Auth admin verification and Nodemailer SMTP delivery.
  - Google OAuth sign-in support.
- **Onboarding & Profile Setup (`/onboarding`, `/complete-profile`):** Select preferred activity interests and complete user profile metadata.
- **Host & Manage Plans (`/create`):** Create in-person or online plans with Zod validation, venue/place search, curated category covers or custom image uploads, slot limits, cost estimates, amenities, topic tags, and plan editing modals.
- **Join Requests & Squad Management:** Review incoming join requests, approve/decline participants, manage squad membership, and receive notifications via the notification bell.
- **Real-Time Squad Chat (`/messages`, `/chat/:activityId`):** Live squad conversations synchronized with Supabase Realtime, plus contextual memory banners and plan quick actions.
- **Shared Expense Splitting:** Create and track group expenses inside squad chats with automatic per-person split cards.
- **Safety, Trust & Reliability:**
  - Safety guidelines modal, Emergency SOS modal, and in-app user/activity reporting and blocking.
  - Post-meetup squad rating modal contributing to user reliability scores.
- **Theming & Web Push:** Light, Dark, and System themes, plus optional OneSignal web push notifications (`/OneSignalSDKWorker.js`).

---

## Technology Stack

| Layer                      | Technologies                                                                         |
| :------------------------- | :----------------------------------------------------------------------------------- |
| **Frontend UI**            | React 19, TypeScript 5.8, Tailwind CSS v4, Lucide React, Sonner                      |
| **Routing & SSR**          | TanStack Start (`@tanstack/react-start`), TanStack Router (`@tanstack/react-router`) |
| **Data & Validation**      | TanStack Query (`@tanstack/react-query`), Zod                                        |
| **Build & Server Runtime** | Vite 8, Nitro (`netlify` preset in production)                                       |
| **Backend Services**       | Supabase (PostgreSQL, Auth, Realtime, Storage), Nodemailer (SMTP OTP)                |
| **Push Notifications**     | OneSignal Web SDK (`react-onesignal` + service worker)                               |
| **Tooling**                | ESLint 9, Prettier 3, Bun / npm                                                      |

---

## Architecture

TribeX uses **TanStack Start** on top of **Vite** and **Nitro** for full-stack SSR and client hydration:

1. **Client SPA & Routes (`src/routes/`):** File-based routing managed by TanStack Router (`src/routeTree.gen.ts`), backed by React Query for caching and Supabase Realtime subscriptions for live updates.
2. **Custom Server Entry (`src/server.ts`):** Handles `/api/otp/request` and `/api/otp/verify` CORS and JSON endpoints, delegates page rendering and server functions (`@tanstack/react-start/server-entry`), and renders friendly fallback HTML error pages on unhandled server errors.
3. **Database & Auth (`src/integrations/supabase/`):**
   - Browser/SSR anon client (`client.ts`) uses `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` for user-authenticated queries enforced by Row Level Security (RLS).
   - Server-only admin client (`client.server.ts`) uses `SUPABASE_SERVICE_ROLE_KEY` exclusively inside server functions and API routes (never exposed to client bundles).
4. **Shared Reference Codebase (`myapp/`):** Preserves the non-Android Flutter/Dart application core (`lib/`, `assets/`, `test/`, `web/`, `pubspec.yaml`, `docs/`) as cross-platform feature reference. Native Android platform wrappers and build folders (`android/`, `myapp/android/`, Capacitor config) have been removed from the repository.

---

## Repository Structure

```text
.
├── docs/                       # Audit and engineering documentation
├── myapp/                      # Preserved non-Android Flutter/Dart reference core, web & tests
│   ├── assets/                 # Visual assets and curated media
│   ├── docs/                   # Additional historical/project documentation
│   ├── lib/                    # Dart screens, models, services, widgets
│   ├── test/                   # Flutter widget & service tests
│   └── web/                    # Flutter web shell assets
├── public/                     # Static public files (favicons, robots.txt, OneSignalSDKWorker.js)
├── src/                        # Primary Web Application source
│   ├── components/             # Feature modals, cards, navigation, and UI primitives (ui/)
│   ├── hooks/                  # React hooks (use-auth.ts, use-location.ts)
│   ├── integrations/supabase/  # Browser & server Supabase clients, middleware, DB types
│   ├── lib/                    # Domain helpers, geo/categories, OTP/push server functions
│   └── routes/                 # File-based TanStack routes
├── supabase/
│   ├── config.toml             # Supabase project configuration
│   └── migrations/             # 47 SQL migrations defining tables, RPCs, RLS, triggers
├── .env.example                # Safe environment variable template
├── .gitignore                  # Exclusion rules for secrets, caches, builds, OS files
├── netlify.toml                # Netlify build, preset, and security headers config
├── package.json                # Web scripts and dependencies
├── tsconfig.json               # TypeScript compiler configuration
└── vite.config.ts              # Vite + TanStack Start + Nitro build configuration
```

---

## Prerequisites

- **Node.js** `20+` (`netlify.toml` targets `NODE_VERSION = "20"`)
- **npm** (or **Bun**, lockfiles `package-lock.json` and `bun.lock` are both preserved)
- A **Supabase** project with the SQL migrations in `supabase/migrations/` applied
- _(Optional)_ **Gmail SMTP** App Password (`GMAIL_USER` / `GMAIL_APP_PASS`) for sending OTP emails
- _(Optional)_ **OneSignal** Web App ID & REST API Key for browser push notifications

---

## Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/Maynk20/tribeX-app.git
   cd tribeX-app
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

   _(If using Bun: `bun install`)_

> **Windows PowerShell note:** If PowerShell script execution policy blocks `npm.ps1` / `npx.ps1`, run commands via `npm.cmd` or directly execute binaries in `.\node_modules\.bin\vite.cmd`.

---

## Environment Variables Setup

Create a local `.env` file from `.env.example` (never commit `.env` to Git):

```bash
cp .env.example .env
```

| Variable                        | Scope           | Required            | Description                                            |
| :------------------------------ | :-------------- | :------------------ | :----------------------------------------------------- |
| `SUPABASE_PROJECT_ID`           | Server          | Optional            | Supabase project reference ID                          |
| `SUPABASE_URL`                  | Server          | Yes                 | Supabase project URL (`https://<project>.supabase.co`) |
| `SUPABASE_PUBLISHABLE_KEY`      | Server          | Yes                 | Supabase publishable/anon key                          |
| `SUPABASE_SERVICE_ROLE_KEY`     | **Server only** | Yes (for OTP/admin) | Supabase service role key (never prefix with `VITE_`)  |
| `VITE_SUPABASE_PROJECT_ID`      | Client          | Optional            | Client-exposed Supabase project reference ID           |
| `VITE_SUPABASE_URL`             | Client          | Yes                 | Client-exposed Supabase URL                            |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client          | Yes                 | Client-exposed Supabase publishable key                |
| `GMAIL_USER`                    | **Server only** | Optional            | Sender Gmail address for Nodemailer OTP emails         |
| `GMAIL_APP_PASS`                | **Server only** | Optional            | Gmail App Password for SMTP transport                  |
| `ONESIGNAL_APP_ID`              | Server          | Optional            | OneSignal application ID for push dispatch             |
| `ONESIGNAL_REST_API_KEY`        | **Server only** | Optional            | OneSignal REST API key                                 |

---

## Local Development

Start the Vite + TanStack Start development server on port `8080`:

```bash
npm run dev
```

Open [http://localhost:8080](http://localhost:8080) in your browser.

Type-check and lint locally:

```bash
npx tsc --noEmit
npm run lint
npm run format
```

---

## Building & Deployment

### Production Build

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

### Netlify Deployment

This repository includes `netlify.toml` preconfigured for Netlify SSR:

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Nitro preset:** `NITRO_PRESET = "netlify"`
- **Node version:** `20`

When deploying on Netlify, configure all required runtime variables in **Site configuration -> Environment variables**, especially server-only credentials (`SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_USER`, `GMAIL_APP_PASS`, and optional OneSignal keys).

---

## Database & Backend Configuration

Database schema, indexes, PostgreSQL RPC functions, Row Level Security (RLS) policies, triggers, and Storage setup are defined in chronological SQL migrations under `supabase/migrations/` (47 migration files).

Apply them to your Supabase instance using the Supabase CLI or Supabase SQL Editor before deploying the application in production.

---

## Available Scripts

| Script              | Command                             | Description                                |
| :------------------ | :---------------------------------- | :----------------------------------------- |
| `npm run dev`       | `vite dev --port 8080 --strictPort` | Start development server on port 8080      |
| `npm run build`     | `vite build`                        | Build production client and server bundles |
| `npm run build:dev` | `vite build --mode development`     | Build development mode output              |
| `npm run preview`   | `vite preview`                      | Preview built bundle locally               |
| `npm run lint`      | `eslint .`                          | Run ESLint across project files            |
| `npm run format`    | `prettier --write .`                | Format codebase with Prettier              |

---

## Screenshots

No screenshots are currently included in this repository.

---

## Security & Platform Notes

- **Secret management:** `.env`, `.env.*`, keystores, certificates, and `supabase/.temp/` are excluded in `.gitignore`. Keep `SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_APP_PASS`, and `ONESIGNAL_REST_API_KEY` strictly in server environment variables and never expose them in client code or Git commits.
- **Security headers:** `netlify.toml` sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and long-lived immutable caching headers for `/assets/*`.
- **Android removal notice:** Native Android build directories (`android/`, `myapp/android/`), `capacitor.config.ts`, `scripts/prepare-capacitor-build.js`, and `myapp/flutter_launcher_icons.yaml` have been removed to maintain a clean Web-focused repository. Android APK/Gradle/Capacitor native builds are no longer runnable directly from this repository.

---

## Contributing

1. Create a feature branch from `master`.
2. Keep changes scoped and run `npx tsc --noEmit`, `npm run lint`, and `npm run build` before opening a pull request.
3. Never commit `.env` files, API secrets, or generated build artifacts (`dist/`, `.output/`, `.netlify/`, `node_modules/`).
4. Avoid rewriting published Git history (`force push`, `rebase`, or amending pushed commits), per [AGENTS.md](AGENTS.md).

---

## License

No `LICENSE` file is currently present in this repository.
