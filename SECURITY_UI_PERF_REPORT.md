# Security, UI, and Performance Remediation Report

**Project:** Grace Christian Matrimony  
**Date:** 2026-12-03  
**Status:** Implemented and locally verified. **Not committed, pushed, or deployed.**

---

## 1. Vulnerability Audit — Before / After

| Scope | Before (full) | Before (production) | After (full) | After (production) |
|---|---:|---:|---:|---:|
| `server/` | 10 (2 critical, 5 high, 3 moderate) | 5 high | **0** | **0** |
| `client/` | 4 high | 4 high | **0** | **0** |
| Repository root | 4 high | 4 high | **0** | **0** |

All four final audits (`npm audit` and `npm audit --omit=dev` in server and client) report **0 vulnerabilities**. The root workspace was also re-audited after adding the same safe overrides and reports **0**.

### Dependency changes

- Server direct updates: `zod@4.6.7`, `vitest@4.1.12`.
- Server transitive overrides: `deepmerge-ts@8.0.2`, `effect@3.22.6`, `minimatch@11.0.10`.
- Root workspace overrides: same three packages.
- Prisma remains on **6.19.3**. No Prisma 7/8 major upgrade was applied.
- Client unused dependencies removed: `socket.io-client`, `zod`, `react-hook-form`, `@hookform/resolvers`.
- Remaining client dependencies: React, React DOM, React Router, Axios, Framer Motion, Lucide, and Google OAuth.

No `npm audit fix --force` or destructive migration was used.

---

## 2. Source-Level Security Fixes

- **CSV formula injection:** admin payment exports now neutralise cells beginning with `=`, `+`, `-`, `@`, tab, or carriage return and quote every cell safely.
- **Search query validation:** `minAge`, `maxAge`, `minHeight`, and `maxHeight` are parsed as bounded integers; invalid/non-finite values return `400 VALIDATION_ERROR` instead of reaching Prisma or `Date` with `NaN`. Pagination is also bounded.
- **Razorpay verification bypass:** signature bypass is now allowed only when `PAYMENT_SANDBOX_ENABLED=true` outside production (or in `NODE_ENV=test`). Production rejects verification when the gateway secret is missing.
- **Biodata privacy:** downloads now require an active, approved, non-deleted profile, and enforce visibility, suspension, account-status, and blocked-user checks.
- **Profile detail privacy:** direct profile views now reject hidden profiles and deleted/suspended/inactive users for non-owners/non-admins.
- **Admin settings hardening:** only `payment_config`, `matching_weights`, and `website_content` are accepted. Values are schema-validated (ranges, booleans, UPI ID, weight limits, size limit) before upsert.
- **Zod 4 compatibility:** error handling uses `err.issues`; consent literals use Zod 4 error options.
- **Test mode hardening:** the existing temporary subscription test route remains gated by `SUBSCRIPTION_TEST_MODE=false` by default and is explicitly false in `render.yaml`.

---

## 3. UI, Text Visibility, and Hover Fixes

- Removed undefined Tailwind tokens from `VerificationBadges.jsx`, `NotificationsPage.jsx`, and `SettingsPage.jsx` (`navy`, `slateMuted`, `ivory`, `gold-dark`, `font-serif`, etc.).
- Replaced hard-coded white cards/text with theme variables so dark and light palettes both render readable text.
- Added proper notification read/unread backgrounds and dividers using `--surface`, `--primary-soft`, `--border`, `--text`, and `--muted`.
- Added `.nav-link` / `.nav-link-active` CSS with real hover and active states. Inline styles that blocked hover no longer apply.
- Fixed `.btn-primary:hover` so text turns white against the dark hover background instead of becoming unreadable in dark mode.
- Added hover feedback to the mood palette controls.
- Removed the unused global Razorpay checkout script.
- Applied the stored theme variables **before React renders**, preventing a light-card/white-text flash on dark-mode load.
- Body background/text now follow the selected palette instead of being hard-coded to the lavender palette.
- Added main landmarks, `aria-label` for the icon-only home link, and `inert` for the closed mobile drawer.
- Added missing meta description and a valid `robots.txt`.

### UI verification

Lighthouse on the local production-style build:

| Page | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|
| Landing | **1.00** | **1.00** | **1.00** |
| Login | **1.00** | **1.00** | **1.00** |
| Register | **1.00** | **1.00** | **1.00** |

No browser console errors were reported on those pages.

> Screenshots could not be captured because the Browser tab is not considered visible in this environment. Verification used Lighthouse, accessibility snapshots, computed styles, and the production build.

---

## 4. Performance Changes

- Added Vite manual chunks: `react-vendor`, `motion`, `icons`, `google-auth`, and `http`.
- Memoised `AuthContext` and `ThemeContext` values/callbacks.
- Memoised `ProfileCard` and stabilised its interest handler.
- Replaced repeated notification fetches on every route change with a `notifications:updated` event and user-change refresh.
- Added shared Cloudinary URL optimisation (`f_auto,q_auto,w_*`) and lazy/async image loading for profile cards, profile detail, wizard thumbnails, and the UPI QR.
- Replaced the 873.9 KB hero JPEG with:
  - `hero-couple.jpg` — **146.9 KB**
  - `hero-couple.webp` — **125.9 KB**
- Hero now uses `<picture>` with WebP + JPEG fallback, explicit dimensions, `fetchPriority="high"`, and async decoding.

### Bundle sizes

| Asset | Before | After |
|---|---:|---:|
| Main entry JS | 507.10 kB (162.52 kB gzip) | **257.09 kB (78.29 kB gzip)** |
| React vendor | — | 51.61 kB (18.17 kB gzip) |
| Motion vendor | — | 129.61 kB (42.75 kB gzip) |
| Icons vendor | — | 22.17 kB (4.86 kB gzip) |
| HTTP vendor | — | 59.15 kB (22.24 kB gzip) |
| Main CSS | — | 32.26 kB (6.78 kB gzip) |

The >500 kB Vite warning is resolved. Vendor chunks are cached separately from the entry bundle.

---

## 5. Test Results

| Check | Result |
|---|---|
| Server tests | **41 / 41 passed** under Vitest 4.1.12 |
| Prisma schema validation | **Valid** |
| Client production build | **Passed** |
| Server audit (full) | **0 vulnerabilities** |
| Server audit (production) | **0 vulnerabilities** |
| Client audit (full) | **0 vulnerabilities** |
| Client audit (production) | **0 vulnerabilities** |
| Root audit (full/production) | **0 vulnerabilities** |
| Lighthouse landing/login/register | **1.00 accessibility, 1.00 best practices, 1.00 SEO** |

Regression coverage added for:

- Zod 4 field errors and custom consent messages.
- Invalid numeric search filters returning `400`.
- Unsupported admin setting keys returning `400`.
- CSV formula-injection neutralisation.
- Hidden-profile access returning `403`.
- Hidden-profile biodata download returning `403`.

---

## 6. Remaining Risks / Deployment Checks

1. **Local Prisma generation:** `prisma generate` can fail locally with `EPERM ... query_engine-windows.dll.node` while the local API process holds the DLL. Render builds start cleanly and should not be affected; stop the local API before regenerating locally.
2. **Local API process:** the API currently running on port `5000` may still hold the previous code. Restart it to live-verify the new endpoints.
3. **Manual UPI fallback:** `MembershipPage.jsx` still contains a personal UPI fallback. Confirm `CHURCH_UPI_ID` and `CHURCH_BENEFICIARY_NAME` point to the intended church account before taking payments.
4. **Payment flags:** keep `PAYMENT_SANDBOX_ENABLED=false` and `SUBSCRIPTION_TEST_MODE=false` in production.
5. **Prisma major versions:** do not run `npm audit fix --force`. Prisma stays on 6.19.3 and the audit is clean with the overrides.
6. **No secrets were printed or changed.** The real `.env` was left untouched.

---

## 7. Exact Render Deployment Instructions (after approval)

### Build Command

```bash
npm --prefix server ci && npm --prefix server run build && npm --prefix client ci && npm --prefix client run build
```

### Start Command

```bash
npm --prefix server run prisma:deploy && npm --prefix server start
```

### Health Check Path

```text
/api/health
```

### Required production environment variables

Set these on the **single Render Web Service**:

- `NODE_ENV=production`
- `DATABASE_URL` — Render PostgreSQL internal URL
- `CLIENT_URL` — `https://<your-service>.onrender.com` (no trailing slash)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET` — use Render **Generate**
- `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`
- `RESEND_API_KEY`, `EMAIL_FROM`
- `OTP_LENGTH=6`, `OTP_EXPIRY_MINUTES=5`, `OTP_RESEND_COOLDOWN_SECONDS=60`, `OTP_MAX_ATTEMPTS=5`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (optional unless Razorpay is enabled)
- `PAYMENT_SANDBOX_ENABLED=false`
- `SUBSCRIPTION_TEST_MODE=false`

`VITE_API_URL` is not required for the single-service deployment; the client uses same-origin `/api`.

### Database

- Migrations run automatically on start via `prisma migrate deploy`.
- The migration set includes the additive `20261203120000_add_subscription_test_mode` migration (enum values + `is_test_mode` column).
- Seed once after the first deploy only if needed:

```bash
node prisma/seed.js
```

### Verification checklist

1. `GET https://<service>.onrender.com/api/health` → `200`
2. `GET https://<service>.onrender.com/api/ready` → `200` with `database: "connected"`
3. Refresh `/`, `/login`, `/register`, `/dashboard`, `/search`, `/admin/dashboard`
4. Google sign-in → `/welcome` → registration → `/dashboard`
5. Search, profile view, interest, notification, settings, admin approval/payment, CSV export
6. Confirm mobile drawer hover/close and dark/light theme switching

No commit, push, or Render deployment was performed.
