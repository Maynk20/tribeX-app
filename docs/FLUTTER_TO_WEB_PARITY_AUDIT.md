# TribeX — Flutter to Web Complete Feature & Visual Parity Audit

**Date:** December 3, 2026  
**Source of Truth:** `/myapp` (Flutter Android Application — read-only)  
**Implementation Target:** Repository Root Web Application (`React 19`, `TypeScript`, `TanStack Start`, `TanStack Router`, `TanStack Query`, `Tailwind CSS v4`, `Supabase`, `Nitro/Netlify`, `Capacitor`)  

---

## 1. Executive Summary & Architectural Baseline

A full source audit of **all Flutter screens, widgets, state providers, models, utilities, theme tokens, and services** under `/myapp` compared against the **entire Web source tree (`src/`)**, `index.html`, build configuration (`vite.config.ts`, `netlify.toml`), and Supabase SQL migrations reveals strong backend alignment on core tables and RPCs, paired with **significant UI, UX, responsive-layout, theme, business-logic, and feature gaps** in the Web application.

### Verified Technology Stacks
| Layer | Flutter App (`/myapp`, Source of Truth) | Web App (Root, Target) |
|---|---|---|
| Framework | Flutter / Dart (`provider`) | React `19.2.0` + TypeScript `5.8.3` + Vite `8.0.16` |
| Routing / SSR | Navigator 1.0 + `MainShell` (`IndexedStack`) | TanStack Start `1.168.26` + TanStack Router `1.170.16` + Nitro (`netlify` preset) |
| State / Data | `Provider` (`AuthState`, `ActivitiesState`, `ChatState`, `NotificationsState`, `ThemeState`) | TanStack Query `5.101.1` + Supabase Realtime + `localStorage` |
| Styling | `AppColors`, `AppTokens`, `AppTheme` (Material 3 Light & Dark, `Plus Jakarta Sans` 400–900) | Tailwind CSS v4 (`src/styles.css`) + Radix UI + Lucide icons |
| Backend | Supabase Auth, PostgreSQL RLS/RPCs, Realtime, Storage | Identical Supabase project + TanStack server functions for OTP/OneSignal push |
| Mobile Packaging | Native Flutter Android | Optional Capacitor Android (`CAPACITOR_BUILD=true`) |

### Baseline Tooling Status
- `tsc --noEmit`: Passing (exit code `0`)
- `eslint`: `2` `@typescript-eslint/no-explicit-any` errors in `src/lib/services.ts` (`lines 467, 475`), `7` `react-refresh/only-export-components` warnings, plus existing Prettier formatting drift across unmodified files.

---

## 2. Global Design System, Theme & Responsive Layout Gaps

| Area | Flutter Reference (`/myapp`) | Current Web Implementation | Severity | Required Parity Fix |
|---|---|---|---|---|
| **Typography Weights** | `Plus Jakarta Sans` 400, 500, 600, 700, 800, 900 (`pubspec.yaml`, `app_theme.dart`) | `index.html` only loads `wght@700;800;900` — body text (`400/500/600`) falls back to system fonts | **Medium** | Load `wght@400;500;600;700;800;900` in `index.html` and map typography tokens consistently |
| **Theme Switcher (`System` / `Light` / `Dark`)** | `ThemeState` persisted in `SharedPreferences`; toggled via 3-way `SegmentedButton` in `SettingsScreen` | `src/styles.css` defines `:root` and `.dark` variables (`#F8FAFC` / `#080C14` / `#141C2B`), but **no theme provider/manager or UI toggle exists anywhere** | **High** | Build persistent `ThemeProvider` (`system`/`light`/`dark`) syncing `.dark` class on `<html>` (with pre-paint script in `index.html`) + 3-way segmented selector in Settings |
| **Viewport Container vs Responsive Grid** | Mobile-native full viewport | `src/routes/__root.tsx:228` hard-caps the entire app in `max-w-md` (`448px`), conflicting with `src/routes/index.tsx:896` (`sm:grid-cols-2 lg:grid-cols-3`) and making desktop/tablet screens squeeze 2–3 cards inside `448px` or waste screen width | **Critical** | Use mobile-first app-shell sizing that preserves the exact Flutter card proportions on mobile (`375px–448px`) while cleanly adapting container max-widths (`max-w-5xl` / `max-w-6xl` on Explore/Messages/Create/Profile, focused `max-w-xl` / `max-w-2xl` on Auth/Onboarding/Chat/Settings) and responsive BottomNav/header alignment |
| **Fixed Footer vs `BottomNav` Collision** | `CreatePlanScreen` hides `MainShell` bottom bar (push route) and shows sticky bottom step bar | `src/routes/create.tsx:724` uses `fixed bottom-0 z-40` while `__root.tsx` does NOT include `/create` in `hideChrome`, causing the Create footer and `BottomNav` (`z-50`) to overlap on `/create` | **Critical** | Position `/create` sticky step bar cleanly above `BottomNav` (or inside page flow / `bottom-[calc(4rem+env(safe-area-inset-bottom))]` / desktop bar) with zero overlap |
| **Route Back Navigation** | Stack pop (`Navigator.pop()`) returns to caller | `chat.$activityId.tsx` hardcodes `to="/messages"`; `terms-and-policies.tsx` hardcodes `to="/profile"` even if opened from `/auth` or `/profile/settings` | **Medium** | Use router history back when available (`window.history.length > 1`), with clean fallback route |

---

## 3. Screen-by-Screen & Feature-by-Feature Parity Audit

### 3.1 Welcome Splash & Gate Flow (`__root.tsx`, `welcome-splash.tsx`)
- **Flutter (`MainShell` + `WelcomeSplash`):** Checks auth -> `/complete-profile` if `!hasCompletedProfile` -> `/onboarding` if `!hasCompletedOnboarding` -> 4-tab `IndexedStack` + centered animated `104x104` rounded-28 logo card (`logo.png`), `"WELCOME TO"`, `"tribeX"`, sparkling personalized greeting (`"Good to see you, ..."`) -> auto-completes after `1200ms` (or tap).
- **Web (`__root.tsx` + `welcome-splash.tsx`):** Redirect gates match (`complete-profile` -> `onboarding`), `favicon.png` matches `logo.png` (`78,875` bytes). **Minor visual polish:** ensure `WelcomeSplash` uses crisp card border/elevation & light/dark tokens matching Flutter, plus click/tap anywhere dismissal.

### 3.2 Authentication (`/auth`, `auth.tsx`, `otp-auth-form.tsx`)
| Feature | Flutter (`AuthScreen`) | Web (`auth.tsx` + `otp-auth-form.tsx`) | Gap |
|---|---|---|---|
| Header / Close | `AppBar` with top-left `X` close button back to Explore | No close button on `/auth` | **Missing Close button** (lets browsing guests dismiss Sign In) |
| Mode Switcher | Segmented `Sign up` / `Log in` pill **above** form inputs | Text toggle link hidden below submit button | **Layout & UX mismatch** — replicate top segmented pill switcher |
| Form Validation & Notices | Full name + Email + Username (`a-z0-9_`); red/indigo Notice banner with inline `"Log In instead"` / `"Sign Up instead"` CTA button | Notice banner works with `OtpAuthForm`, keep exact behavior & polish | Align styling cleanly |
| OTP Entry | 6-digit input with `Change email` pill, **auto-submits on 6th digit**, 60s resend timer | Requires clicking Verify button after entering 6th digit | **Missing 6-digit auto-submit** + subtle UX alignment |

### 3.3 Complete Profile (`/complete-profile`, `complete-profile.tsx`)
| Field / Behavior | Flutter (`CompleteProfileScreen`) | Web (`complete-profile.tsx`) | Gap |
|---|---|---|---|
| Header & Copy | `AppBar` `"Complete Profile"`, eyebrow `"WELCOME TO TRIBEX"`, `"Hey {name}!"`, subtitle, `"Continue to Interests"` CTA | Card with step label & `"Save & Continue"` | Align header/copy while keeping Web avatar/name/username editing as helpful additions |
| **Phone (Optional)** | TextField (`Phone Number (Optional)`) saved to `profiles.phone` | **Missing** | **Must add `phone` field** |
| **Gender** | Dropdown (`Male`, `Female`, `Other`, `Prefer not to say`) saved to `profiles.gender` — needed immediately for Women-Only plan access! | **Missing** | **Must add `gender` selector** (with `Prefer not to say` default, case-tolerant check for Women-Only) |
| City & GPS | `PlaceSearchDialog` populates `city`, `latitude`, `longitude`; requires `city.length >= 2` | `PlaceSearch` + optional GPS button (keep GPS button too so web users can quick-pin!) | Keep both `PlaceSearch` and GPS quick-pin |

### 3.4 Onboarding (`/onboarding`, `onboarding.tsx`)
| Feature | Flutter (`OnboardingScreen`) | Web (`onboarding.tsx`) | Gap |
|---|---|---|---|
| Categories List | All **30** categories from `AppCategories.all` with emoji + label (`cricket`, `badminton`, `board_games` pre-selected or key format) | Only **12** outdated hardcoded strings (`Cricket`, `Football`, `Trek`, etc.) | **Critical mismatch** — must use shared 30 `CATEGORIES` from `src/lib/categories.ts` |
| Minimum Selection & Counter | Eyebrow `"STEP 1 OF 1"`, `"What are you into?"`, counter badge `"{n} selected (min 3)"` (turns emerald when `>= 3`), `"Continue to tribeX"` button disabled until `>= 3` | Only requires `>= 1`, no counter badge, different title/button copy | **Critical mismatch** — enforce `min 3`, live counter pill, Flutter header/CTA |

### 3.5 Explore Feed (`/` — `index.tsx`, `ActivityCard`, `SearchFilterSheet`, `PlaceSearch`)
| Feature | Flutter (`ExploreScreen` + `ActivityCard` + `SearchFilterSheet`) | Web (`index.tsx`) | Gap |
|---|---|---|---|
| Category Emoji Map | All 30 categories have emojis & Lucide icons (`AppCategories`) | `services.ts:CATEGORY_EMOJI` only maps **11** keys (`categories.ts` has all 30!) | **Fix `services.ts` `emojiFor` to delegate to `src/lib/categories.ts`** so all 30 render proper emojis everywhere (Feed, Messages, Chat, Profile) |
| **Virtual Plan Card UI** | Shows `Video` icon, `"Virtual · {location}"` or `"Virtual Event · Online"`; if host or accepted shows tappable green `"Join Meeting · Tap to open link"` button (calls `get_meeting_link` RPC, copies or opens URL); otherwise shows lock row `"Meeting link visible once joined"` | Shows Globe badge and `"Online"`, **never shows Join Meeting CTA or locked hint on cards** | **High parity gap** |
| **Virtual Plan GPS Gate Bug** | `safetyBlock`: `!a.isOnline && !profileHasGpsLocation` (`Request to Join` works for virtual plans even without GPS; also `requestToJoin` skips GPS check when `isOnline`) | `index.tsx:1104` checks `!hasProfileGpsLocation` on **all** plans (blocking Virtual plans!) and `services.ts:requestToJoin` throws for Virtual plans | **Critical bug fix in both UI (`!a.is_online`) and `services.ts:requestToJoin`** |
| **Interactive `"Add GPS Location"` Button** | Clicking `"Add GPS Location"` triggers feedback/navigation to set GPS location | Disabled plain button — clicking does nothing | **Make `"Add GPS Location"` interactive** (prompt GPS capture directly or navigate to `/profile/settings`) |
| **Category Pills & Subcategory Emojis** | Group chips title-cased (`Sports & Outdoor`, etc.); Subcategory chips include emoji + label (`🏏 Cricket`); Mode pill (`All`, `In-Person`, `Virtual`); Scope pill (`Discover`, `Joined`, `Hosting`) | Group chips all-caps small text (`uppercase tracking-wider`); Subcategory pills lack emoji | Match Flutter group capitalization, subcategory emojis, and active visual states |
| **15 km Discovery Banner & `"Location unavailable"` Card** | Section title switches to `"Plans within 15 km"` + `"Showing activities around {place}"` + dismissible `"15 km radius ✕"` chip (auto-collapses after 10s or click); shows `"Location unavailable"` prompt card with `"Use GPS"` + `✕` when `place == null` | Always shows `"Plans within 15 km"` without `"Showing activities around..."` subtitle, dismissible badge, or `"Location unavailable"` prompt card | Add dismissible `"15 km radius"` chip, subtitle, and `"Location unavailable"` card |
| **Search Clear Button & Scroll-to-Top FAB** | Search bar has inline `✕` clear button; Floating `arrowUp` button appears after scrolling down | Missing `✕` clear button inside search bar; missing Scroll-to-Top button | Add both |
| **Plan Feed Limit / Pagination** | Loads 30 at a time with infinite scroll + `"Showing x plans"` | Hard-capped `.limit(25)` / `fetchNearbyActivities(..., 50, 0)` with no load more | Add `"Load more plans"` pagination / raise limit gracefully |
| **Extract Reusable `ActivityCard`** | Standalone `ActivityCard` widget reused in Feed and Create Preview | Monolithic inline `ActivityCard` inside `src/routes/index.tsx` | Extract `src/components/activity-card.tsx` for reuse across Explore & Create Step 2 Live Preview |

### 3.6 Create Plan (`/create` — `create.tsx`) & Edit Plan (`edit-plan-modal.tsx`)
| Feature | Flutter (`CreatePlanScreen` & `StorageService`) | Web (`create.tsx` & `edit-plan-modal.tsx`) | Gap |
|---|---|---|---|
| **Wizard Step Organization** | **Step 1 (`What & when`):** Format (`In-Person Venue` / `Online / Virtual`), Title (`0/80`), Description (`0/500`), Category groups + emoji pills, Date & Time<br>**Step 2 (`Where & who`):** Online (`Meeting Link`, `Platform (Optional)`, lock note) OR In-Person (`Venue / Location` + `my_location`, `PIN THE VENUE` card w/ `GPS` & `Search Place`/`Change`), `TOTAL SLOTS` & `COST / HEAD`, `SAFETY CONTROLS` card (`Women-only`, `Verified-only`)<br>**Step 3 (`Details & preview`):** Cover Photo (w/ Cover Picker modal), Amenities (`!isOnline`), Topic tags, Full `ActivityCard` **LIVE PREVIEW** | Format was in Step 1, Cost/Safety were in Step 2, no `Platform (Optional)`, no explicit `GPS` button inside Pin card, unpinned creates silently defaulted to Bengaluru (`DEFAULT_LAT/LON`), Step 2 preview wasn't real `ActivityCard`, footer collided with `BottomNav` | **Realign step structure & controls cleanly to match Flutter + fix footer + stop silently pinning random Bengaluru coordinates if user didn't pick/pin venue** (warn clearly or keep `null` if geocoding not performed? Wait: check DB `get_nearby_activities` needs coords for physical plans within 15km — best UX: match Flutter's `useCurrentLocation` + `PlaceSearch` + smart geocode fallback, warning user clearly if unpinned vs silent Bengaluru!) |
| **Cover Photo Picker (Create & Edit)** | Dedicated modal with: Upload (`Gallery`), Camera (mobile/capture), **Curated Unsplash Cover Templates by category** (2–3 photos for 20 categories + fallback set), **OR Paste Image URL (`https://...`)** + Apply | Only `<input type="file">` upload! Zero curated templates and zero custom URL input | **Build reusable `CoverPickerModal` (`src/components/cover-picker-modal.tsx`) with Upload, Camera capture (`capture="environment"`), Category Curated Templates, and Custom URL** and wire into both `create.tsx` and `edit-plan-modal.tsx` |

### 3.7 Messages Inbox (`/messages`, `messages.tsx`, `services.ts:listUserChats`)
| Feature | Flutter (`MessagesScreen` + `ChatState`) | Web (`messages.tsx` + `listUserChats`) | Gap |
|---|---|---|---|
| **Conversation Ordering & Previews** | Fetches latest message per squad; sorts conversations by **latest activity timestamp** (last message `createdAt` fallback event `dateTime`); shows `You: ...`, `{SenderName}: ...`, `📢 System text`, or `💰 Split expense request`, else `🌐 Virtual Event` / `📍 Location` | Sorted only by event `date_time`; **shows zero last-message preview** (`chat.location · formattedDate` only) | **Critical UX gap** — add batch latest-message lookup + exact preview formatting & sorting |
| **List Item Visuals** | Eyebrow `"INBOX"`, `"Messages"` heading, Search bar with clear `✕`, **Host avatar** (`48px` rounded-full or `48x48` category emoji tile), `Virtual` / `In-Person` pill next to title, `DateFormatter.formatChatDate` timestamp (`5:30 PM` / `Yesterday` / `Oct 9`) | Category emoji only (no host avatar), no `Virtual`/`In-Person` badge, no search clear button | Replicate exact Flutter row layout & badges |
| **Empty States** | Separate empty states for empty search (`Clear Search` button) vs no chats (`Explore Plans` + `Create a Plan` buttons) | Plain dashed box with single link | Match Flutter empty states & dual CTAs |

### 3.8 Squad Chat (`/chat/$activityId`, `chat.$activityId.tsx`, `ExpenseCard`, `RateSquadModal`)
| Feature | Flutter (`ChatScreen` + `CheckInPanel` + `MessageBubbleWidget` + `ExpenseCardWidget` + `RateSquadModal`) | Web (`chat.$activityId.tsx` + components) | Gap |
|---|---|---|---|
| **Activity Query & Virtual Meeting Hub** | Includes `is_online`, `meeting_link`; Header shows `Virtual` / `In-Person` pill, video cam button (`Virtual Meeting Link` modal w/ Copy link); `CheckInPanel` swaps to **`VIRTUAL MEETING HUB`** (`ONLINE` badge, **Join Meeting** green button, **Copy** button, **Squad Members (n)** count) | `chat.$activityId.tsx:66` `.select("id, host_id, title, category, date_time, location, latitude, longitude, women_only, verified_only")` **omits `is_online` and `meeting_link`**! Header & CheckInPanel have **zero virtual support** | **Critical bug/gap** — select `is_online, meeting_link` (resolved via `get_meeting_link` RPC for security shield/privacy!), build Virtual Meeting Hub + header Virtual Modal |
| **Messages Pagination & Realtime** | Loads 40 messages + **"Load earlier messages"** button; Realtime updates for `messages`, **`expenses`, and `expense_shares`** | Hard cap `.limit(50)`, **no pagination**; realtime listens to `messages` only — **updates to `expense_shares` (Paid toggles!) don't refresh automatically** | **Add `Load earlier messages` pagination + realtime subscriptions for `expenses` and `expense_shares`** |
| **Chat Message Rendering** | **Calendar Day Separators** (`Today`, `Yesterday`, `Friday, October 9`), **System Event Pills** (e.g. `info` icon pill for join/leave notifications), **Consecutive Same-Sender Grouping** (indented continuation bubbles without duplicate avatar/name), **Optimistic Send + Failed/Retry UI**, **Per-message Report (`chat_message`)** action on other users' bubbles | Flat bubbles without day separators, without system-event styling, without sender grouping, without failed-retry, and without per-message Report button | Implement full Flutter chat timeline UX (hover/tap report menu on Web for accessibility + desktop ergonomics!) |
| **ExpenseCard Parity** | Shows `PAID (x/y)`, **`Split between: Alice · Bob (you)`** participants banner, rounded `₹Total Bill` / `₹Per Person` summary card, member initials/avatars, UPI Pay + Mark Paid/Pending | Missing `"Split between:"` banner; decimal/style mismatch; add paid/total visual parity while keeping Web UPI modal/copy support | Add participants banner + align card layout |
| **Rating Badges (`services.ts` vs `rating_item.dart`)** | **6** badges: `punctual` (⏰ Punctual), `team_player` (🤝 Team Player), `great_energy` (⚡ Great Energy), `skilled` (🎯 Super Skilled), `great_host` (👑 Great Host), `friendly` (😊 Friendly & Warm) | Only **4** badges (`punctual`, `friendly`, `team_player`, `reliable` — mismatching Android badge keys!) | **Sync `RATING_BADGES` in `src/lib/services.ts` to all 6 Android badges** |

### 3.9 Profile (`/profile`, `profile.tsx`)
| Feature | Flutter (`ProfileScreen`) | Web (`profile.tsx`) | Gap |
|---|---|---|---|
| **Hosted Plans Actions** | `Manage (n)` pill + circular `Edit` (`pencil`) + circular `Chat` (`messageSquare`) + circular `Delete` (`trash2`) + `Event ended · Rate your squad` | Has `Manage` and `Delete` ONLY — **`Edit` and `Chat` buttons were omitted from JSX even though `EditPlanModal` state (`editingPlan`) is already declared!** | **Add `Edit` and `Chat` action buttons** on Hosted plan cards |
| **Reliability Label & Badges** | Shows percentage badge + dynamic label (`Elite Host`, `Verified Regular`, `Building Trust` or title helper) and review count | Uses `getReliabilityTitle` + reliability pill; align post-event banner & layout cleanly | Polish visual parity |

### 3.10 Settings (`/profile/settings`, `profile.settings.tsx`)
| Feature | Flutter (`SettingsScreen`) | Web (`profile.settings.tsx`) | Gap |
|---|---|---|---|
| **Appearance Theme Selector** | `PREFERENCES` card includes **`Appearance`** (`System` / `Light` / `Dark`) 3-way toggle | **Missing** | **Add Appearance selector (`System` / `Light` / `Dark`)** |
| **Report a Problem / Issue** | Modal with **Issue Category dropdown** (`Safety & Conduct`, `Bug or Technical Glitch`, `Inappropriate Plan`, `Other`) + detailed description -> calls **real `ReportService.submitReport` (`public.reports`)** | **Fake `setTimeout(..., 800)` mock!** Never writes to Supabase | **Critical security/functionality gap** — replace mock with real `submitReport` to `public.reports` + Issue Category selector |
| **Send Feedback** | Bottom sheet with **5-star rating** + textarea (`_showFeedbackModal`) | Uses plain modal without star selector; store feedback cleanly (and/or `reports` with feedback note or honest feedback handler matching Flutter) | Add 5-star rating selector matching Flutter! |
| **FAQs** | **4 inline expandable accordion rows** inside `HELP & SUPPORT` card (`How do join requests work?`, `Is tribeX free to use?`, `What is the Safety Shield?`, `How is Reliability Score calculated?`) | Opens separate dialog modal with different questions | Add inline expandable FAQs matching Flutter (can keep concise & clean!) |
| **Edit Profile Gender & Location** | Capitalized Gender values (`Male`, `Female`, `Other`, `Prefer not to say`), Avatar upload/remove, Phone, City + GPS button | Uses lowercase (`female`, `male`, `non-binary`, `other`), Edit Details lacks `PlaceSearch` city selector (only GPS button!) | Support both existing lowercase DB values on read cleanly while aligning dropdown to Flutter + add `PlaceSearch` inside Edit Profile modal |

---

## 4. Database, Backend & Netlify Compatibility Notes
- **No destructive schema changes needed:** `reports`, `ratings`, `activities`, `join_requests`, `messages`, `expenses`, `expense_shares`, `notifications`, `blocks`, and RPCs (`get_nearby_activities`, `get_meeting_link`, `get_squad_members`, `submit_squad_rating`, `check_in_activity`, `accept_join_request`, `remove_join_request`, `remove_user_from_activity`, `list_activity_join_profiles`, `delete_user_account`) already exist in migrations.
- **No mock data:** Report submission must write to `public.reports`. Meeting links for Virtual plans must use `get_meeting_link(_activity_id)` RPC so links stay shielded until accepted.
- **Netlify / TanStack Start SSR Safety:** All browser APIs (`localStorage`, `window.matchMedia`, `navigator.geolocation`, `document`) must be guarded (`typeof window !== "undefined"` / inside `useEffect`) so Netlify SSR renders cleanly without hydration errors.

---

## 5. Phase 2 Implementation Execution Plan
1. **Milestone A — Core Theme, Fonts, Layout, Splash, Services Foundation:**
   - Update `index.html` (`Plus Jakarta Sans` 400–900 + pre-hydration theme class initializer).
   - Add `src/lib/theme.tsx` (`ThemeProvider` & `useTheme`), `src/lib/date-formatter.ts` (`formatWhen`, `formatChatDate`, `formatTime`, `formatDateSeparator`, `isSameDay`), and `src/lib/curated-covers.ts` (20+ category cover sets matching `StorageService`).
   - Update `src/lib/services.ts`: map `CATEGORY_EMOJI` via `src/lib/categories.ts` (all 30), update `RATING_BADGES` to 6 Android badges, fix `requestToJoin` so virtual plans (`is_online = true`) don't require GPS, add `listMessages` pagination + `listUserChats` last-message preview enrichment + `updateProfile` support, resolve ESLint `no-explicit-any` errors in `listActivityJoinProfiles`.
   - Update `src/routes/__root.tsx`, `src/components/bottom-nav.tsx`, `src/components/welcome-splash.tsx` for responsive desktop/tablet/mobile shell without `max-w-md` constraint breaking desktop/tablet grids.
2. **Milestone B — Auth, Complete Profile, Onboarding, Terms:**
   - Update `src/routes/auth.tsx` + `src/components/otp-auth-form.tsx` (Close `X` button, top segmented `Sign up`/`Log in` pill, 6-digit auto-submit).
   - Update `src/routes/complete-profile.tsx` (`phone`, `gender`, step header/copy, keeping avatar/name/username/city+GPS).
   - Update `src/routes/onboarding.tsx` (all 30 `CATEGORIES`, `STEP 1 OF 1`, min 3 + live badge).
   - Update `src/routes/terms-and-policies.tsx` (back button history navigation + 5 quick-jump cards matching Flutter).
3. **Milestone C — Reusable `ActivityCard`, `CoverPickerModal`, Explore, Create & Edit Plan:**
   - Create `src/components/activity-card.tsx` (full Flutter visual/functional parity: Virtual Meeting join/copy CTA, locked link notice, interactive GPS CTA, Safety Shield, Urgent badge, amenities, tags, host verification, actions).
   - Create `src/components/cover-picker-modal.tsx` (Upload file, Camera capture, Category Curated Templates, Paste Image URL).
   - Create `src/components/search-filter-sheet.tsx` (Sort by Date/Distance/Popularity + 5 quick filters + Reset + Apply).
   - Update `src/routes/index.tsx` (search `X` clear, category emojis, 15km banner & `"Location unavailable"` card, `!a.is_online` GPS gate fix, pagination/Load more, scroll-to-top button).
   - Update `src/routes/create.tsx` & `src/components/edit-plan-modal.tsx` (Flutter step order, `Platform (Optional)`, Pin Venue GPS + Search card, CoverPickerModal, full `ActivityCard` Live Preview, clean footer positioning without `BottomNav` collision).
4. **Milestone D — Messages, Chat, Profile, Settings:**
   - Update `src/routes/messages.tsx` (host avatar + emoji fallback, `Virtual`/`In-Person` badge, sorted latest-message preview + `formatChatDate`, search `X` clear, empty states).
   - Update `src/routes/chat.$activityId.tsx` + `src/components/expense-card.tsx` (`is_online`/`meeting_link` query + RPC resolution, Virtual Meeting Hub in `CheckInPanel` + header video modal, day date separators, system event pills, grouped consecutive bubbles, per-message Report button, optimistic retry, realtime `expenses`/`expense_shares`, Load earlier messages pagination, `Split between:` banner on ExpenseCard, router back nav).
   - Update `src/routes/profile.tsx` (add `Edit` and `Chat` buttons on Hosted cards + polish).
   - Update `src/routes/profile.settings.tsx` (`Appearance` System/Light/Dark segmented toggle, real Supabase `reports` insert w/ Issue Category for Report a Problem, 5-star Send Feedback sheet, 4 inline expandable FAQs, capitalized `Gender` options + `PlaceSearch` in Edit Profile).
5. **Milestone E — Build, Lint, Browser Visual & Functional Verification + Final Implementation Report (`docs/FLUTTER_TO_WEB_IMPLEMENTATION_REPORT.md`).**
