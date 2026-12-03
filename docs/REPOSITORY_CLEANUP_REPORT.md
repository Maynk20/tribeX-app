# TribeX — Repository Cleanup & Restructuring Report

**Repository:** `https://github.com/Maynk20/tribeX-app`  
**Branch:** `master` (base commit `5272462bb43cb51700d71c00a89795fa26aa6d57`)  
**Scope:** Security hardening, Android platform removal, build/cache cleanup, configuration simplification, `README.md` rewrite, and full verification of the Web application.

---

## 1. Repository Audit Summary

Before cleanup, the tracked Git index contained **382 files**, mixing the primary Web application (`src/`, `public/`, `supabase/`) with native Android build wrappers (`android/`, `myapp/android/`), Capacitor build scripts, ephemeral CLI metadata (`supabase/.temp/`), IDE files (`myapp/.vscode/`), untracked-eligible credentials (`.env`, hardcoded keys in `myapp/docs/README.md`), and an outdated root `README.md`.

After cleanup:

- **125 tracked files** were removed or untracked from the Git index.
- **5 tracked files** were updated (`.gitignore`, `README.md`, `vite.config.ts`, `package.json`, `myapp/docs/README.md`).
- **1 report file** was added (`docs/REPOSITORY_CLEANUP_REPORT.md`).
- **257 pre-existing tracked files** remain preserved alongside this report (**258 tracked files** total).
- The primary **React + TypeScript + TanStack Start + Vite + Nitro + Supabase** web application, all **47** SQL migrations under `supabase/migrations/`, package manifests/lockfiles (`package.json`, `package-lock.json`, `bun.lock`, `bunfig.toml`), and the preserved non-Android Flutter/Dart reference files under `myapp/` (`lib/`, `assets/`, `test/`, `web/`, `pubspec.*`) remain intact and operational.

---

## 2. Pre-Cleanup Backup & Git Safety Checks

To ensure complete recoverability before making changes without altering published Git history:

1. Verified branch and remote state: local `master` and `origin/master` were both aligned at `5272462bb43cb51700d71c00a89795fa26aa6d57` with a clean working tree prior to edits.
2. Created a full Git bundle containing all **22** repository refs (branches, backups, tags) outside the working directory and verified it via `git bundle verify` (`exit code 0`).
3. Preserved existing commit history strictly as-is (no `git rebase`, `git commit --amend`, filter-repo, or force-push, per `AGENTS.md`).

---

## 3. Deleted & Untracked Files Inventory

| Path / Group                                                                        |  Tracked Count   | Action Taken                                                     | Reason                                                                                   |
| :---------------------------------------------------------------------------------- | :--------------: | :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `android/`                                                                          |        53        | `git rm -r` + removed untracked asset outputs                    | Capacitor native Android project wrapper and Gradle files outside Web scope              |
| `myapp/android/`                                                                    |        56        | `git rm -r` + removed `.gradle` / `local.properties`             | Flutter native Android project wrapper, Kotlin entrypoint, Gradle caches                 |
| `capacitor.config.ts`                                                               |        1         | `git rm`                                                         | Exclusively configured Capacitor Android asset/app ID packaging                          |
| `scripts/prepare-capacitor-build.js`                                                |        1         | `git rm` + removed empty `scripts/` dir                          | Helper script used exclusively by removed `build:cap` Android packaging workflow         |
| `myapp/flutter_launcher_icons.yaml`                                                 |        1         | `git rm`                                                         | Exclusively generated native launcher icons for removed Android target                   |
| `.env`                                                                              |        1         | `git rm --cached .env` (**kept on disk**)                        | Contained real environment secrets; untracked from Git while preserving local dev `.env` |
| `supabase/.temp/`                                                                   |        9         | `git rm --cached -r` + gitignored                                | Ephemeral Supabase CLI linked-project and version metadata                               |
| `myapp/.vscode/`                                                                    |        2         | `git rm --cached -r` + gitignored                                | Editor-specific `launch.json` and `tasks.json`                                           |
| `src/hooks/use-mobile.tsx`                                                          |        1         | `git rm`                                                         | Unused hook with zero imports or references anywhere in `src/`                           |
| `myapp/build/`, `myapp/.dart_tool/`, `.wrangler/`, `dist/`, `.output/`, `.netlify/` | Untracked caches | Deleted stale artifacts during cleanup / covered by `.gitignore` | Local generated build/cache directories excluded from Git tracking                       |

---

## 4. Android Removal Impact Analysis

- **Removed capabilities:**
  - Generating Android APK/AAB packages via Capacitor (`android/`, `capacitor.config.ts`, `scripts/prepare-capacitor-build.js`, `npm run build:cap`).
  - Building native Flutter Android binaries directly from `myapp/` (`myapp/android/`, `myapp/flutter_launcher_icons.yaml`).
  - Conditional `CAPACITOR_BUILD=true` relative base-path mode inside `vite.config.ts`.
- **Preserved capabilities & files:**
  - All Web application source code (`src/routes/`, `src/components/`, `src/hooks/use-auth.ts`, `src/hooks/use-location.ts`, `src/lib/`, `src/integrations/supabase/`, `src/server.ts`, `src/router.tsx`, `src/start.ts`, `src/entry-client.tsx`).
  - All `public/` assets (`favicon.ico`, `favicon.png`, `robots.txt`, `OneSignalSDKWorker.js`).
  - All `supabase/` config and **47** SQL migrations.
  - All non-Android Flutter/Dart source, web shell, assets, docs, and tests (`myapp/lib/`, `myapp/assets/`, `myapp/test/`, `myapp/web/`, `myapp/pubspec.yaml`, `myapp/pubspec.lock`).
  - Reference scan (`git grep`) confirmed zero remaining imports or active references to `use-mobile`, `capacitor.config`, `prepare-capacitor-build`, `CAPACITOR_BUILD`, or `build:cap` in application code or web configs (only historical reference docs and Flutter lockfile dependency metadata remain).

---

## 5. Security & Credential Protection Findings

### Remediation Applied in Working Tree

1. **Untracked `.env` safely:** Removed `.env` from the Git index via `git rm --cached .env` while retaining the local `.env` file on disk (`fs.existsSync(".env") === true`) so local development and server route checks continue working without interruption.
2. **Redacted hardcoded documentation credentials:** Replaced an exposed `SUPABASE_SERVICE_ROLE_KEY` JWT and Gmail App Password literals in `myapp/docs/README.md` (lines 74, 76, and 134) with `<REDACTED — set in .env / server host only>`.
3. **Full secret scan verification:** Both `secret_scan.mjs` and an extended pattern scan (checking `sb_secret_*`, private key blocks, Google API keys, JWTs, Gmail credentials, OneSignal REST keys, and PostgreSQL connection strings across all **257** remaining tracked files) returned **0 matches**.

> **URGENT ACTION REQUIRED — SECRET ROTATION:**  
> Because `.env` (containing `SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_USER`, and `GMAIL_APP_PASS`) and the unredacted `myapp/docs/README.md` were already pushed in prior commits on `origin/master`, removing them from the latest commit **does not remove them from historical Git commits**. Per project policy (`AGENTS.md`), published Git history was **not** rewritten or force-pushed. You should immediately:
>
> 1. **Rotate `SUPABASE_SERVICE_ROLE_KEY`** in the Supabase Dashboard and update the new key in Netlify Environment Variables and your local `.env`.
> 2. **Revoke and regenerate `GMAIL_APP_PASS`** in Google Account App Passwords and update Netlify Environment Variables and local `.env`.

---

## 6. Updated `.gitignore` Rules

Hardened root `.gitignore` to ensure secrets, keystores, ephemeral CLI state, IDE configs, Flutter build outputs, and server/bundling build outputs are excluded:

- **Build & server outputs:** `dist/`, `dist-ssr/`, `.output/`, `.nitro/`, `.vinxi/`, `.netlify/`, `.wrangler/`, `.tanstack/**`, `*.tsbuildinfo`
- **Flutter/Dart caches:** `.dart_tool/`, `myapp/.dart_tool/`, `myapp/build/`
- **Environment & mobile signing secrets:** `.env`, `.env.*` (with `!.env.example` exception), `.dev.vars`, `*.jks`, `*.keystore`, `*.p12`, `*.pfx`, `*.pem`, `*.key`, `key.properties`, `google-services.json`, `GoogleService-Info.plist`, `*firebase*adminsdk*.json`
- **Supabase CLI & editor state:** `supabase/.temp/`, `.vscode/*` (`!.vscode/extensions.json`), `myapp/.vscode/`, `.idea/`

---

## 7. Configuration & Code Cleanup Changes

- **`vite.config.ts`:** Removed the Capacitor conditional (`isCapacitorBuild` / `process.env.CAPACITOR_BUILD === "true"`) and hardcoded standard web `base: "/"` with `nitro: { renderer: false }`.
- **`package.json`:** Removed the obsolete `"build:cap"` script; preserved all runtime/dev dependencies, `package-lock.json`, `bun.lock`, and `bunfig.toml`.
- **`src/hooks/use-mobile.tsx`:** Removed after confirming zero references across `src/`.

---

## 8. Root `README.md` Rewrite

Rewrote [README.md](../README.md) from scratch with strictly verified repository facts covering:

- Project overview, objectives, and feature set (15 km local + virtual discovery, 30 categories across 5 groups, 4 venue amenities, 6-digit Email OTP & Google OAuth, plan wizard, realtime chat, expense splits, SOS/reporting/blocking, reliability ratings, themes, web push).
- Technology stack, SSR/API architecture (`src/server.ts` `/api/otp/request` & `/api/otp/verify`, RLS vs service-role clients), and preserved `myapp/` reference scope.
- Exact cleaned directory tree, prerequisites, installation (including Windows PowerShell `npm.cmd` note), `.env.example` variable table without real values, local dev/build/Netlify instructions, database migrations count (**47** files), script reference, security notes, Android removal notice, and truthful disclosures that no screenshots or `LICENSE` file currently exist in the repository.

---

## 9. Final Clean Repository Structure

```text
.
├── docs/                       # Engineering & cleanup documentation (incl. this report)
├── myapp/                      # Non-Android Flutter/Dart core, web assets, tests, docs
├── public/                     # Static public files (favicons, robots.txt, OneSignalSDKWorker.js)
├── src/                        # Primary Web Application (components/, hooks/, integrations/, lib/, routes/)
├── supabase/                   # config.toml and 47 SQL migration files
├── .env.example                # Environment variable template (no real values)
├── .gitignore                  # Hardened exclusion rules
├── AGENTS.md                   # Repository workflow policy
├── netlify.toml                # Netlify SSR build, Node 20, headers configuration
├── package.json                # Web dependencies and npm scripts
├── tsconfig.json               # TypeScript configuration
└── vite.config.ts              # Vite + TanStack Start + Nitro config
```

---

## 10. Build & Verification Results

All checks below were executed after all code, configuration, `.gitignore`, `README.md`, and redaction edits (and formatted with Prettier on modified files `README.md`, `vite.config.ts`, `package.json`, `myapp/docs/README.md`):

| Check                             | Command                                                                       | Result                                                                                                                                                                                                                                         |
| :-------------------------------- | :---------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Formatting (edited files)**     | `prettier --write README.md vite.config.ts package.json myapp/docs/README.md` | **Passed**                                                                                                                                                                                                                                     |
| **TypeScript Typecheck**          | `tsc --noEmit`                                                                | **Passed** (`0` errors)                                                                                                                                                                                                                        |
| **ESLint (semantic rules)**       | `eslint --rule "prettier/prettier: off" src`                                  | **0 errors**, `2` pre-existing warnings (`react-refresh/only-export-components` in `src/components/expense-card.tsx` and `src/lib/theme.tsx`)                                                                                                  |
| **ESLint (full default config)**  | `eslint src`                                                                  | **Exits 1** due to `845` pre-existing `prettier/prettier` style errors in untouched source files + `2` warnings                                                                                                                                |
| **Unit Assertions**               | `node verify_parity.mjs`                                                      | **Passed** (`5` modules verified: `date-formatter.ts`, `message-utils.ts`, `curated-covers.ts`, `geo.ts`, `categories.ts`)                                                                                                                     |
| **Default Production Build**      | `vite build`                                                                  | **Passed** (built client + `.output` Nitro server bundle cleanly)                                                                                                                                                                              |
| **Netlify SSR Build**             | `NITRO_PRESET=netlify vite build`                                             | **Passed** (built `.netlify/functions-internal/server/` + `dist/` cleanly in 2.97s)                                                                                                                                                            |
| **Netlify SSR Route & API Probe** | `node --env-file=.env test_netlify_ssr.mjs`                                   | **Passed**: `8/8` routes returned HTTP `200` (`/`, `/auth`, `/create`, `/messages`, `/profile`, `/terms-and-policies`, `/complete-profile`, `/onboarding`) with `0` missing assets; `POST /api/otp/request` returned HTTP `200` (`NO_ACCOUNT`) |
| **Fresh Vite Dev Server Smoke**   | `vite dev --port 8089 --strictPort` + HTTP fetch probe                        | **Passed**: `9/9` routes returned HTTP `200` with root app shell + `POST /api/otp/request` returned HTTP `200`; server terminated cleanly afterward                                                                                            |
| **Secret Scans**                  | `secret_scan.mjs` + extended byte scan (`257` tracked files)                  | **Passed** (`0` matches; `.env` untracked while retained on disk)                                                                                                                                                                              |

---

## 11. Limitations & Notes

- **Live headless browser UI inspection:** Automated Chromium DevTools UI checks could not be executed in this environment because the Chrome DevTools endpoint (`DevToolsActivePort`) was unavailable; runtime SSR HTML generation, asset manifest linking, and `/api/otp/request` behavior were verified directly against both the live Vite dev server (`8089`) and the built Netlify serverless handler.
- **Pre-existing ESLint formatting drift:** `845` pre-existing `prettier/prettier` formatting warnings/errors in untouched files under `src/` were intentionally left unformatted so cleanup diffs stayed clean and localized. Running `npm run format` can normalize them whenever desired.
- **No license file:** No `LICENSE` file exists in the repository; add one explicitly if public open-source licensing is desired.

---

## 12. Git Commit & Remote Sync Status

All changes have been prepared on branch `master` (descended cleanly from `5272462bb43cb51700d71c00a89795fa26aa6d57`) with zero published history rewrites or force pushes, and with `.env` untracked and build/cache outputs excluded by `.gitignore`.
