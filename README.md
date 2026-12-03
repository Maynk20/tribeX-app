<div align="center">

# 🔥 tribeX

### Plans nearby. Squad in minutes. Zero overthinking.

**TribeX** is a hyper-local meetup app that helps you find people to *actually do things with* — cricket at 11 PM, a study sesh, a board game night, or a virtual hangout. No more "we should hang out sometime" 💀

<br/>

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-tribexapp.netlify.app-6366f1?style=for-the-badge)](https://tribexapp.netlify.app)

[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)
[![React](https://img.shields.io/badge/React_19-20232a?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind_v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![TanStack](https://img.shields.io/badge/TanStack_Start-ef4444?style=flat-square)](https://tanstack.com/start)
[![Netlify](https://img.shields.io/badge/Netlify-00c7b7?style=flat-square&logo=netlify&logoColor=white)](https://www.netlify.com)

[**Try it**](https://tribexapp.netlify.app) · [**Report a bug**](https://github.com/Maynk20/tribeX-app/issues) · [**Request a feature**](https://github.com/Maynk20/tribeX-app/issues)

</div>

---

## 👀 Peep the vibe

<div align="center">
<table>
  <tr>
    <td align="center"><img src="assets/screenshots/explore.jpg" width="280" alt="TribeX Explore screen"/><br/><sub><b>Explore</b> · nearby plans, filters, categories</sub></td>
    <td align="center"><img src="assets/screenshots/profile.jpg" width="280" alt="TribeX Profile screen"/><br/><sub><b>Profile</b> · host rating & reliability score</sub></td>
  </tr>
</table>
</div>

---

## 🤔 Why TribeX?

Everyone's online. Nobody's *outside*. TribeX fixes that:

- 📍 **See what's happening within 15 km** (or hop on a virtual plan if you're feeling lazy)
- 🙋 **Host your own plan** in under a minute
- 💬 **Chat with your squad** the moment you're in
- 💸 **Split the bill** without the awkward math
- 🛡️ **Stay safe** with reports, blocking, SOS & reliability scores

---

## ✨ Features

### 🔎 Discover
- Nearby + virtual plans in one feed
- **30 categories** across 5 groups: *Sports & Outdoor · Education & Skills · Tech & Creative · Games & Entertainment · Wellness*
- Filters for distance, city, keywords & venue vibes (`WiFi` · `Power Outlets` · `Quiet Zone` · `Cafe / Snacks`)
- Tabs for **Discover / Joined / Hosting** so you never lose track

### 🎯 Host a plan
- In-person or online
- Venue / place search
- Curated cover images or upload your own
- Slot limits, cost estimates, amenities & topic tags
- Edit anytime

### 🤝 Squad life
- Join requests → host approves or declines
- Real-time group chat (Supabase Realtime)
- Shared expense splitting with auto per-person cards
- Notification bell + optional web push (OneSignal)

### 🔐 Easy sign-in
- Passwordless **6-digit Email OTP**
- **Google OAuth**
- Quick onboarding: pick your interests, finish your profile, done

### 🛡️ Trust & safety
- Safety guidelines + Emergency SOS modal
- Report & block users or plans
- Post-meetup squad ratings → **reliability score** (yes, "100% Reliable · Elite Host" is a real badge 😎)

### 🎨 Looks good, always
- Light, Dark & System themes

---

## 🔄 How it works

```
 Discover  ──▶  Request to join  ──▶  Host approves  ──▶  Squad chat  ──▶  Meet up  ──▶  Rate each other
```

---

## 🧰 Tech stack

| Layer | What we use |
| :-- | :-- |
| **Frontend** | React 19, TypeScript 5.8, Tailwind CSS v4, Lucide React, Sonner |
| **Routing & SSR** | TanStack Start + TanStack Router |
| **Data & Validation** | TanStack Query, Zod |
| **Build & Server** | Vite 8, Nitro (`netlify` preset) |
| **Backend** | Supabase (PostgreSQL, Auth, Realtime, Storage), Nodemailer (SMTP OTP) |
| **Push** | OneSignal Web SDK |
| **Tooling** | ESLint 9, Prettier 3, Bun / npm |

---

## ⚡ Quick start

**You'll need:** Node.js `20+`, npm (or Bun), and a [Supabase](https://supabase.com) project.

```bash
# 1. clone it
git clone https://github.com/Maynk20/tribeX-app.git
cd tribeX-app

# 2. install
npm install        # or: bun install

# 3. set up env
cp .env.example .env

# 4. run it
npm run dev
```

Open **http://localhost:8080** and you're in 🎉

> 🪟 **Windows PowerShell blocking `npm`?** Use `npm.cmd` instead, or run `.\node_modules\.bin\vite.cmd` directly.

<details>
<summary><b>🔑 Environment variables (click to expand)</b></summary>

<br/>

| Variable | Scope | Required | What it does |
| :-- | :-- | :-- | :-- |
| `SUPABASE_PROJECT_ID` | Server | Optional | Supabase project reference ID |
| `SUPABASE_URL` | Server | ✅ | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Server | ✅ | Supabase publishable / anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | ✅ (OTP/admin) | Service role key. **Never** prefix with `VITE_` |
| `VITE_SUPABASE_PROJECT_ID` | Client | Optional | Client-side project ID |
| `VITE_SUPABASE_URL` | Client | ✅ | Client-side Supabase URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client | ✅ | Client-side publishable key |
| `GMAIL_USER` | **Server only** | Optional | Sender Gmail for OTP emails |
| `GMAIL_APP_PASS` | **Server only** | Optional | Gmail App Password |
| `ONESIGNAL_APP_ID` | Server | Optional | OneSignal app ID |
| `ONESIGNAL_REST_API_KEY` | **Server only** | Optional | OneSignal REST API key |

</details>

<details>
<summary><b>🗄️ Database setup</b></summary>

<br/>

Schema, indexes, RPC functions, RLS policies, triggers and Storage config live in `supabase/migrations/` (**47 migrations**). Apply them with the Supabase CLI or the Supabase SQL Editor before going to production.

</details>

<details>
<summary><b>📜 Available scripts</b></summary>

<br/>

| Script | Command | Description |
| :-- | :-- | :-- |
| `npm run dev` | `vite dev --port 8080 --strictPort` | Dev server on port 8080 |
| `npm run build` | `vite build` | Production build |
| `npm run build:dev` | `vite build --mode development` | Dev-mode build |
| `npm run preview` | `vite preview` | Preview the build locally |
| `npm run lint` | `eslint .` | Lint everything |
| `npm run format` | `prettier --write .` | Format everything |

Type-check anytime with `npx tsc --noEmit`.

</details>

---

## 🚢 Deploy to Netlify

`netlify.toml` is already set up for SSR:

| Setting | Value |
| :-- | :-- |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Nitro preset | `NITRO_PRESET = "netlify"` |
| Node version | `20` |

Add your env vars in **Site configuration → Environment variables**, especially the server-only ones (`SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_USER`, `GMAIL_APP_PASS`, OneSignal keys).

---

## 🏗️ Architecture

1. **Routes** (`src/routes/`) — file-based routing with TanStack Router, React Query for caching, Supabase Realtime for live updates.
2. **Server entry** (`src/server.ts`) — handles `/api/otp/request` and `/api/otp/verify`, SSR, server functions and friendly error pages.
3. **Supabase** (`src/integrations/supabase/`)
   - `client.ts` → browser/SSR client, protected by Row Level Security.
   - `client.server.ts` → admin client, **server-only**, never shipped to the browser.
4. **`myapp/`** — the original Flutter/Dart app, kept as a feature reference. Native Android wrappers and Capacitor config were removed to keep this repo web-focused.

<details>
<summary><b>📁 Folder structure</b></summary>

<br/>

```text
.
├── assets/screenshots/         # README screenshots
├── docs/                       # Audit & engineering docs
├── myapp/                      # Flutter/Dart reference core
├── public/                     # Static files (favicons, robots.txt, OneSignal worker)
├── src/
│   ├── components/             # Modals, cards, nav, UI primitives
│   ├── hooks/                  # use-auth, use-location
│   ├── integrations/supabase/  # Clients, middleware, DB types
│   ├── lib/                    # Geo, categories, OTP & push helpers
│   └── routes/                 # TanStack file-based routes
├── supabase/
│   ├── config.toml
│   └── migrations/             # 47 SQL migrations
├── .env.example
├── netlify.toml
├── package.json
├── tsconfig.json
└── vite.config.ts
```

</details>

---

## 🗺️ Roadmap

- [x] Nearby + virtual plan discovery
- [x] Join requests & host approvals
- [x] Real-time squad chat
- [x] Expense splitting
- [x] Reliability ratings
- [ ] Installable PWA (add to home screen)
- [ ] Rate limiting on OTP endpoints
- [ ] Automated tests + CI
- [ ] More cities & community growth 🌍

Got an idea? [Open an issue](https://github.com/Maynk20/tribeX-app/issues) 💡

---

## 🤝 Contributing

PRs are welcome! Quick rules:

1. Branch off `master`.
2. Keep changes small and focused.
3. Run `npx tsc --noEmit`, `npm run lint` and `npm run build` before opening a PR.
4. **Never** commit `.env`, secrets or build output (`dist/`, `.output/`, `.netlify/`, `node_modules/`).
5. Don't rewrite published Git history (no force push / rebase / amend on pushed commits). See [AGENTS.md](AGENTS.md).

---

## 🔒 Security notes

- Secrets stay in server env vars only. `.env*` files are git-ignored.
- `netlify.toml` ships with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and long-lived caching for `/assets/*`.
- Found a vulnerability? Please open a private report via the repo's **Security** tab instead of a public issue.

---

## 📄 License

Released under the [MIT License](LICENSE). Use it, learn from it, build on it. ✌️

---

<div align="center">

### If TribeX made you smile, drop a ⭐ — it really helps!

Built with ☕ and way too many late nights by [**Mayank Thakkar**](https://github.com/Maynk20)

</div>
