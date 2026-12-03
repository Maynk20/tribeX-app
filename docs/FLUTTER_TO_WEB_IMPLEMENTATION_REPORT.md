# TribeX — Flutter-to-Web Implementation & Verification Report

> **Target:** Repository root Web Application (`React 19 + TypeScript + TanStack Start + TanStack Router + TanStack Query + Tailwind CSS v4 + Supabase + Nitro / Netlify SSR + Capacitor`)  
> **Source of Truth:** Flutter Android Application under `/myapp` (**strictly untouched** throughout all changes)  
> **Companion Audit:** [`docs/FLUTTER_TO_WEB_PARITY_AUDIT.md`](./FLUTTER_TO_WEB_PARITY_AUDIT.md)

---

## 1. Executive Summary

The repository-root Web application has been updated to match the Flutter Android application screen-by-screen across visual design tokens, typography, light/dark theming, responsive multi-viewport layout, navigation, core business workflows, real Supabase persistence, and real-time squad messaging/expenses.

### Key Architectural & Visual Corrections
1. **Theme & Pre-Paint Hydration Parity:** Added `ThemeProvider` and `useTheme()` (`system` / `light` / `dark`, persisted under `localStorage` key `"tribex:theme"`) in `src/lib/theme.tsx`, wired in `src/routes/__root.tsx`, and added a synchronous pre-paint `.dark` initializer plus `Plus Jakarta Sans:wght@400;500;600;700;800;900` and `body.font-brand` to both `src/routes/__root.tsx` (TanStack Start SSR shell) and `index.html`.
2. **Resolved `bg-secondary` vs `bg-muted` Token Collision:** `src/styles.css` defines `--secondary` as Emerald (`hsl(160 84% 39%)`) and `--muted` as neutral slate (`hsl(210 40% 96%)` light / `hsl(217 33% 17%)` dark). Neutral pill buttons, toggles, avatars, and secondary surfaces across cards, modals, wizard steps, and settings were updated from `bg-secondary` to `bg-muted`.
3. **Responsive Layout Beyond Narrow Mobile Column:** Replaced the root `max-w-md` bottleneck in `src/routes/__root.tsx` with `w-full`, centered `BottomNav` in `max-w-2xl` over a full-width bar in `src/components/bottom-nav.tsx`, expanded Explore (`src/routes/index.tsx`) to `max-w-6xl`, Profile (`src/routes/profile.tsx`) to `max-w-3xl`, Complete Profile (`src/routes/complete-profile.tsx`) to `max-w-lg`, Auth (`src/routes/auth.tsx`) to `max-w-md`, and positioned the `Create` wizard footer cleanly above `BottomNav` (`bottom-[calc(4rem+env(safe-area-inset-bottom))]`).
4. **Zero Modifications to `/myapp`:** Verified via `git status --short -- myapp` and `git diff -- myapp` (both empty).

---

## 2. File-by-File Implementation Summary

### 2.1 Core Shared Utilities & Services

| File | Status | Changes Implemented |
| :--- | :--- | :--- |
| `src/lib/theme.tsx` | Created | `ThemeProvider` and `useTheme()` supporting `system`, `light`, `dark`, `"tribex:theme"` persistence, `prefers-color-scheme` listener, and `.dark` class toggling on `document.documentElement`. |
| `src/lib/date-formatter.ts` | Created | Parity helpers matching Flutter `DateFormatter`: `isSameDay`, `formatTime`, `formatWhen`, `formatChatDate`, `timeAgo`, `formatDateSeparator`. |
| `src/lib/curated-covers.ts` | Created | `CURATED_COVERS` map across 20 categories + `getCuratedCovers(category)` fallback templates matching Flutter `StorageService`. |
| `src/lib/message-utils.ts` | Created | `parseExpenseId` (supports both `[[expense:<id>]]` and Flutter `EXPENSE:<id>`), `isSystemMessage`, `getSystemDisplayText`. |
| `src/lib/services.ts` | Modified | Added full 30-category emoji mapping (`CATEGORY_EMOJI` / `emojiFor`), synced `RATING_BADGES` to Flutter's 6 badges (`punctual`, `team_player`, `great_energy`, `skilled`, `great_host`, `friendly`), bypassed profile GPS requirement for virtual plans (`is_online = true`) in `requestToJoin`, removed `any` in `listActivityJoinProfiles`, added `listUserChatsWithPreview` sorted by latest message / event date, added `before`/`limit` message pagination on `listMessages`, and raised `listActivities` primary `.limit` from 25 to 60. |
| `index.html` | Modified | Updated `Plus Jakarta Sans` font weights (`400..900`) and added pre-paint `"tribex:theme"` `.dark` initialization script. |
| `src/routes/__root.tsx` | Modified | Wrapped `AppShell` in `<ThemeProvider>`, updated `head()` Google Fonts link to `wght@400;500;600;700;800;900`, added `suppressHydrationWarning` on `<html>`, injected SSR pre-paint `THEME_INIT_SCRIPT`, added `className="font-brand"` to `<body>`, and changed outer wrapper from `max-w-md` to `w-full`. |
| `src/components/bottom-nav.tsx` | Modified | Full-width backdrop bar with centered `max-w-2xl` 4-column grid matching Flutter `CustomBottomNav`. |

### 2.2 Authentication, Onboarding & Legal Screens

| File | Status | Changes Implemented |
| :--- | :--- | :--- |
| `src/routes/auth.tsx` | Modified | Added top `X` close button and responsive `max-w-md` container. |
| `src/components/otp-auth-form.tsx` | Modified | Added segmented `Sign up` / `Log in` pill switcher on email step and auto-submit upon entering the 6th OTP digit. |
| `src/routes/complete-profile.tsx` | Modified | Added `Phone Number (optional)` and `Gender` (`Male`, `Female`, `Other`, `Prefer not to say`), Flutter header/CTA copy, and responsive `max-w-lg` layout. |
| `src/routes/onboarding.tsx` | Modified | Replaced 12 hardcoded interests with all 30 `CATEGORIES` from `src/lib/categories.ts`, enforced minimum 3 selections, added `STEP 1 OF 1`, live `{selected.size} selected (min 3)` indicator, and `Continue to tribeX` CTA. |
| `src/routes/terms-and-policies.tsx` | Modified | Added router history back navigation, Flutter's 5 Quick Jump anchor chips, Version 1.0 cards, and Detailed Privacy view. |

### 2.3 Explore, Plan Creation & Editing

| File | Status | Changes Implemented |
| :--- | :--- | :--- |
| `src/components/activity-card.tsx` | Created | Shared `ActivityCard` supporting virtual meeting join CTA (`getMeetingLink`), locked link hint (`Meeting link visible once joined`), `!a.is_online` GPS check with clickable `"Add GPS Location"` button, neutral `bg-muted` pills, `formatWhen`, and `formatDistance`. |
| `src/components/cover-picker-modal.tsx` | Created | Reusable cover selector with `Upload Photo`, `Take Photo` (camera capture), `Curated Templates` by category (`getCuratedCovers`), and `Or paste image URL`. |
| `src/components/search-filter-sheet.tsx` | Created | Sort & Filter dialog/sheet matching Flutter `SearchFilterSheet`. |
| `src/routes/index.tsx` | Modified | Responsive `max-w-6xl` multi-column feed, search clear `X` button, title-cased groups + emoji subcategory chips, `"Location unavailable"` banner, dismissible `"15 km radius"` badge with `"Showing activities around ..."`, `!a.is_online` join guard, `Load more plans` pagination (`feedLimit`), and scroll-to-top FAB. |
| `src/routes/create.tsx` | Modified | Reordered wizard steps to match Flutter (`Step 0`: Format, Title, Description, Category with emojis, Date/Time; `Step 1`: Meeting/Platform or Venue + GPS Pin Card, Slots/Cost, Safety Controls; `Step 2`: `CoverPickerModal`, Amenities, Tags, live `ActivityCard` preview); fixed footer placement above `BottomNav` and `bg-muted` toggle tracks. |
| `src/components/edit-plan-modal.tsx` | Modified | Integrated `CoverPickerModal`, category emojis, optional `Platform` field for virtual plans, and `bg-muted` neutral surfaces. |

### 2.4 Messaging, Squad Chat, Expenses, Profile & Settings

| File | Status | Changes Implemented |
| :--- | :--- | :--- |
| `src/routes/messages.tsx` | Modified | Switched to `listUserChatsWithPreview` with real-time message invalidation, host avatar / category emoji tile, `Virtual` / `In-Person` pill, last message preview, `formatChatDate`, search clear `X`, and actionable empty states (`Clear Search` / `Explore Plans` / `Create a Plan`). |
| `src/components/expense-card.tsx` | Modified | Added `{paid}/{total} Paid` badge and `"Split between:"` participants summary banner, replaced `bg-secondary` with `bg-muted`, supports both `EXPENSE:<id>` and `[[expense:<id>]]`. |
| `src/routes/chat.$activityId.tsx` | Modified | Selected `is_online` and resolved `meeting_link` via `getMeetingLink`, added header `Virtual`/`In-Person` pill and Virtual Meeting Link modal, Virtual Meeting Hub in `CheckInPanel`, `"Load earlier messages"` pagination, calendar day separators (`formatDateSeparator`), system event pills, grouped consecutive bubbles, optimistic send + retry UI, per-message `Flag` report trigger, real-time subscriptions on `messages`, `expenses`, and `expense_shares`, and router history back navigation. |
| `src/routes/profile.tsx` | Modified | Restored `Edit` (`Pencil`) and `Chat` (`MessageSquare`) action buttons on Hosted plan cards and expanded layout to `max-w-3xl`. |
| `src/routes/profile.settings.tsx` | Modified | Added `Appearance` (`System` / `Light` / `Dark`) selector, replaced simulated Report delay with real Supabase `submitReport` (`public.reports`) + Issue Category dropdown, added 4 inline expandable FAQs matching Flutter wording, normalized Gender options + added `PlaceSearch` in Edit Profile modal, and switched neutral surfaces from `bg-secondary` to `bg-muted`. |
| `src/components/manage-requests-modal.tsx` | Modified | Updated neutral secondary surfaces from `bg-secondary` to `bg-muted`. |
| `src/components/safety-disclaimer-modal.tsx` | Modified | Updated neutral secondary surfaces from `bg-secondary` to `bg-muted`. |
| `src/components/split-expense-modal.tsx` | Modified | Updated neutral secondary surfaces from `bg-secondary` to `bg-muted`. |

---

## 3. Post-Final-Edit Verification Results

All checks below ran cleanly **after** the final edit (`src/routes/__root.tsx`):

1. **Android Source-of-Truth Protection:**
   - `git status --short -- myapp` -> empty (`0` changes)
   - `git diff -- myapp` -> empty (`0` diffs)
2. **TypeScript Typecheck:**
   - `node .\node_modules\typescript\bin\tsc --noEmit` -> **`TSC=0`** (`0` errors)
3. **ESLint (26 modified/created `src/` files):**
   - `node .\node_modules\eslint\bin\eslint.js --rule 'prettier/prettier: off' <files>` -> **`ESLINT=0`** (`0` errors; `2` `react-refresh/only-export-components` warnings in `src/components/expense-card.tsx` and `src/lib/theme.tsx`)
4. **Prettier Code Style (27 modified/created files: `index.html` + 26 `src/` files):**
   - `.\node_modules\.bin\prettier.cmd --check <files>` -> **`PRETTIER=0`** (`All matched files use Prettier code style!`)
5. **Unit Assertions on Shared Parity Modules (Node v26.13.1):**
   - Verified `src/lib/date-formatter.ts`, `src/lib/message-utils.ts`, `src/lib/curated-covers.ts`, `src/lib/geo.ts`, and `src/lib/categories.ts` -> **`ALL_UNIT_ASSERTIONS_PASSED: 5 modules verified`** (`isSameDay`, `formatWhen`, `formatChatDate`, `formatTime`, `timeAgo`, `formatDateSeparator`, `parseExpenseId` on both `[[expense:...]]` and `EXPENSE:...`, `isSystemMessage`, `getSystemDisplayText`, `CURATED_COVERS` + fallback, `DEFAULT_RADIUS_KM === 15.0`, `haversineKm`, `formatDistance`, `30` `CATEGORIES`, `5` `CATEGORY_GROUPS`, `4` `AMENITIES`, `emojiForCategory`).
6. **Live TanStack Start SSR Verification (Vite Dev Server on `http://localhost:8080`, daemon stopped cleanly afterwards):**
   - Checked `/`, `/auth`, `/create`, `/messages`, `/profile`, `/terms-and-policies`, `/complete-profile`, `/onboarding` -> **all 8 routes returned HTTP `200`** with `fonts400_900=True` (`Plus+Jakarta+Sans:wght@400;500;600;700;800;900`), `themeInit=True` (`tribex:theme`), and `fontBrand=True` (`font-brand`).
7. **Production Builds:**
   - `.\node_modules\.bin\vite.cmd build` -> **`VITE_BUILD=0`** (generated `.output/nitro.json`)
   - `$env:NITRO_PRESET="netlify"; .\node_modules\.bin\vite.cmd build` -> **`NETLIFY_BUILD=0`** (generated `.netlify/functions-internal/nitro.json`)

### Known Environment Limitation (Visual Browser QA)
- Invoking the interactive Chrome browser subagent (`Chrome DevTools MCP`) failed immediately with:
  `Could not find DevToolsActivePort for chrome at C:\Users\thakk\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT)`.
- Because no Chrome remote-debugging session was available in this environment, automated Chromium screenshot inspection and authenticated click-through workflows (`OTP login -> Onboarding -> Create Plan -> Request Join -> Chat / Expenses -> Report / Settings`) should be run manually in a browser against the built Netlify preview or dev server.

---

## 4. Platform-Expected Web vs Android Differences

- **Camera Capture:** Web uses HTML file input (`capture="environment"`) inside `src/components/cover-picker-modal.tsx` instead of Android native `image_picker` / Capacitor camera plugin.
- **Push Notifications & Haptics:** Push registration uses OneSignal Web / Service Worker rather than Android FCM background channels, and haptic feedback is omitted/no-op on standard desktop browsers.
- **Deployment Target:** Production Netlify SSR uses `NITRO_PRESET=netlify` emitting `.netlify/functions-internal/server`, matching `netlify.toml`.

---

## 5. Netlify Production White-Screen, Auth Fix & Performance Optimization Pass

### Root Causes Found & Fixed
1. **Netlify White Screen (`index.html` Nitro Renderer Override & `process.env` Guard):**
   - Nitro auto-detected root `index.html` (`Using index.html as renderer template.`) and bound `/**` in `.netlify/functions-internal/server/main.mjs` to raw `index.html` (`<script type="module" src="/src/entry-client.tsx"></script>`) instead of TanStack Start SSR (`_chunks/ssr-renderer.mjs`). Updated `vite.config.ts` with `nitro: { renderer: false }` for non-Capacitor builds so Netlify serves SSR HTML pointing to built `/assets/index-*.js` and CSS chunks cleanly.
   - Guarded `typeof process !== "undefined"` in `src/integrations/supabase/client.ts` so browser bundles never throw `ReferenceError: process is not defined` when `VITE_SUPABASE_*` env vars are unset at build time.
2. **`/auth` Route Crash (`nodemailer` Browser Leak -> `src/lib/otp-auth.server.ts`):**
   - `src/lib/otp-auth.functions.ts` imported `nodemailer` and exported server handlers at top level, bundling `228 KB` of `nodemailer` + `{ EventEmitter: undefined }` browser-external stubs into `auth-*.js` (`229.9 KB`, throwing `Class extends value undefined` on browser load).
   - Isolated all server-only OTP/SMTP/admin logic into `src/lib/otp-auth.server.ts` (with explicit 5s/7s SMTP timeouts and clear `SUPABASE_SERVICE_ROLE_KEY` check), dynamically imported inside `.handler(...)` in `src/lib/otp-auth.functions.ts`, updated `src/server.ts` imports, removed `zod` bloat from `.functions.ts` (`otp-auth.functions.ts`, `push.functions.ts`, `urgent-push.functions.ts`), and rendered the `/auth` form immediately without blocking behind a checking-session spinner.
   - Result: `dist/assets/auth-*.js` shrank from **`229.9 KB` to `13.8 KB`** (`94%` reduction) with `LEAK_COUNT=0` across all client assets.
3. **Eliminated 2.7s Blocking Splash Curtain, SSR Hydration Mismatch, & Slow Query Waterfalls:**
   - Removed the 2.7s fullscreen `<WelcomeSplash />` overlay and global `{loading ? <PageLoader /> : <Outlet />}` blocker from `src/routes/__root.tsx`, and fixed `useAuth()` (`src/hooks/use-auth.ts`) to match SSR initial state and hydrate synchronously from `localStorage` in `< 1ms`.
   - Unified profile caching onto `["profile", user.id]` across `__root.tsx`, `index.tsx`, `create.tsx`, and `profile.tsx`.
   - Replaced `10` blocking remote `supabase.auth.getUser()` network pre-checks in `src/lib/services.ts` with local `getSessionUserId()`, parallelized `getUserActivities()` (`Promise.all`), skipped redundant `3-arg RPC` retry in `fetchNearbyActivities()`, passed preloaded `hostedIds` to `listPendingRequestsForHost()`, narrowed `messages` preview column selection, added `4s`/`3.5s` `AbortController` timeouts on Nominatim/Photon/Google Places geocoding (`src/lib/place-providers.ts`, `src/routes/create.tsx`), removed duplicate unused `getUserStats` fetch & blocking `PageLoader` on `src/routes/profile.tsx`, and removed `refetchOnMount: "always"` on `src/routes/messages.tsx`.
4. **Bundle & Dead-Code Cleanup (`44` Unused Files Removed + Lazy Modals):**
   - Deleted `43` unused shadcn template components in `src/components/ui/` (retaining `dialog.tsx`, `loader.tsx`, `popover.tsx`, `sonner.tsx`) plus `src/components/welcome-splash.tsx` and unused welcome CSS rules in `src/styles.css`. CSS bundle `styles-*.css` dropped from **`108.1 KB` to `68.03 kB` (`11.61 kB` gzip)**.
   - Lazy-loaded heavy route modals (`SearchFilterSheet`, `ManageRequestsModal`, `EditPlanModal`, `ReportModal`, `EmergencySosModal`, `RateSquadModal`, `SplitExpenseModal`, `CoverPickerModal`) via `React.lazy` + `Suspense`.

### Updated Post-Final-Edit Verification
- `git status --short -- myapp` & `git diff -- myapp` -> empty (`/myapp` untouched)
- `tsc --noEmit` -> **`TSC=0`**, `eslint` -> **`ESLINT=0`**, `prettier --check` -> **`PRETTIER=0`**
- `ALL_UNIT_ASSERTIONS_PASSED: 5 modules verified` (`verify_parity.mjs`)
- `CAP_BUILD=0` (`vite build` w/ `CAPACITOR_BUILD=true` + `scripts/prepare-capacitor-build.js`), `VITE_BUILD=0` (default Nitro build), `NETLIFY_BUILD=0` (`NITRO_PRESET=netlify`)
- `NETLIFY_FN_TEST=0`: invoked `.netlify/functions-internal/server/server.mjs` directly across all `8` routes (`/`, `/auth`, `/create`, `/messages`, `/profile`, `/terms-and-policies`, `/complete-profile`, `/onboarding`) -> **HTTP `200` on all 8 routes**, `missing=0` assets in `dist/`, `rawEntryClient=false`, `themeAndFonts=true`, and `POST /api/otp/request` -> HTTP `200` (`NO_ACCOUNT`).
