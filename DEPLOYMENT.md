# Christian Matrimony — Railway Prototype Deployment Guide

This guide covers deploying **Grace Christian Matrimony** (React + Vite frontend, Node.js + Express backend, PostgreSQL + Prisma ORM, Cloudinary, and Resend Email OTP) as a public testing prototype on **Railway**.

---

## 1. Railway Project Setup

1. Push your repository to **GitHub** (ensure `.env`, `node_modules/`, `private_uploads/`, and `public_uploads/` are in `.gitignore`).
2. Log in to [Railway](https://railway.app) and click **New Project → Deploy from GitHub repo**.
3. You will configure **3 services** inside this Railway project:
   - **PostgreSQL** (Railway managed PostgreSQL or your existing Neon PostgreSQL database)
   - **Backend Service** (Root directory: `/` or `/server` — see Section 3)
   - **Frontend Service** (Root directory: `/client`)

---

## 2. PostgreSQL Configuration

- **Option A — Railway PostgreSQL**: Add **New → Database → Add PostgreSQL** in your Railway project and copy its `DATABASE_URL`.
- **Option B — External Neon / Supabase PostgreSQL**: Use your existing `DATABASE_URL` with `?sslmode=require`.

> **Important:** Never run `prisma migrate reset` or destructive migrations in production. Always use `prisma migrate deploy`.

---

## 3. Backend Service Configuration

Set **Root Directory** to `/` (recommended so `server/` can access `../prisma/schema.prisma` cleanly) or configure paths accordingly.

If Root Directory is `/`:
- **Build Command:**
  ```bash
  npm --prefix server install && npm --prefix server run build
  ```
- **Start Command:**
  ```bash
  npm --prefix server run prisma:deploy && npm --prefix server start
  ```
- **Healthcheck Path:** `/api/health`

*(If Root Directory is `/server`, Railway will not see `../prisma` unless Watch/Root includes the repo root, so keeping Root Directory as `/` with `--prefix server` is strongly recommended.)*

---

## 4. Frontend Service Configuration

Create a second service from the same GitHub repo:
- **Root Directory:** `client`
- **Build Command:**
  ```bash
  npm install && npm run build
  ```
- **Start Command:**
  ```bash
  npm start
  ```
  *(Runs [client/server.js](file:///d:/MATRIMONY/client/server.js), which binds to `0.0.0.0:$PORT` and serves `dist/` with automatic SPA fallback to `index.html` for all React Router routes.)*

---

## 5. Required Environment Variables

### Backend Service Variables
| Variable | Description | Example / Format |
|---|---|---|
| `NODE_ENV` | Runtime environment | `production` |
| `PORT` | Injected automatically by Railway | `5000` (auto-set by Railway) |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `CLIENT_URL` | Deployed Railway frontend URL | `https://your-frontend.up.railway.app` |
| `CORS_ORIGINS` | Optional comma-separated allowed origins | `https://your-frontend.up.railway.app` |
| `JWT_ACCESS_SECRET` | Strong 64-char random secret | *(generate securely)* |
| `JWT_REFRESH_SECRET` | Strong 64-char random secret | *(generate securely)* |
| `COOKIE_SECRET` | Strong cookie signing secret | *(generate securely)* |
| `RESEND_API_KEY` | Resend send-only API key | `re_...` |
| `EMAIL_FROM` | Verified sender email | `"Grace Christian Matrimony <noreply@yourdomain.com>"` |
| `OTP_LENGTH` | OTP digits | `6` |
| `OTP_EXPIRY_MINUTES` | OTP validity window | `5` |
| `OTP_RESEND_COOLDOWN_SECONDS` | Resend cooldown | `60` |
| `OTP_MAX_ATTEMPTS` | Max failed attempts | `5` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | `your_cloud_name` |
| `CLOUDINARY_API_KEY` | Cloudinary API key (backend only) | `your_api_key` |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret (backend only) | `your_api_secret` |
| `RAZORPAY_KEY_ID` | Razorpay test/live key ID | `rzp_test_...` |
| `RAZORPAY_KEY_SECRET` | Razorpay secret | `...` |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook secret | `...` |

### Frontend Service Variables
| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Public Railway backend API URL | `https://your-backend.up.railway.app/api` |

> **Security:** Never place `RESEND_API_KEY`, `CLOUDINARY_API_SECRET`, `JWT_*`, or `DATABASE_URL` in the frontend service or `VITE_*` variables.

---

## 6. Database Migration & Seed Instructions

Migrations are stored in `prisma/migrations/` and run safely via:
```bash
npx prisma migrate deploy --schema=prisma/schema.prisma
```

To seed initial denominations, sample churches, system settings, and the default Pastor Admin account (once):
```bash
node prisma/seed.js
```

---

## 7. CORS Configuration

- Production CORS is configured in [server/src/config/env.js](file:///d:/MATRIMONY/server/src/config/env.js) and [server/src/app.js](file:///d:/MATRIMONY/server/src/app.js) using `CLIENT_URL` / `CORS_ORIGINS`.
- `credentials: true` is enabled with explicit origin matching (never `origin: "*"`), supporting cross-origin HTTP-only refresh cookies (`sameSite: 'none'`, `secure: true` in production).
- `http://localhost:5173` and `http://localhost:5174` remain enabled automatically when `NODE_ENV !== 'production'`.

---

## 8. Resend Domain Verification (Multi-Tester Emails)

With Resend's default `onboarding@resend.dev` sender, Resend restricts delivery to your own Resend account email. To send OTPs to **all prototype testers**:
1. Open [Resend Domains](https://resend.com/domains) and add your domain (or subdomain like `mail.yourdomain.com`).
2. Add the SPF, DKIM, and DMARC DNS records at your DNS provider.
3. Wait for status **Verified**, then set `EMAIL_FROM="Grace Christian Matrimony <noreply@yourdomain.com>"` in the Railway backend variables.

---

## 9. Cloudinary Configuration

- Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the Railway backend service.
- Profile photos upload via `/api/profiles/upload-photo` (magic-byte validated) directly to Cloudinary and persist `url` and `publicId` in `profile_photos`.
- Sensitive verification documents remain in private storage with Pastor/Admin-only authenticated download (`/api/admin/documents/:docId/download`).

---

## 10. Production Testing Checklist

1. **Health Check:** `GET https://your-backend.up.railway.app/api/health` → `200 OK`.
2. **Landing Page & SPA Routing:** Visit `https://your-frontend.up.railway.app/register` and refresh the browser (must load cleanly without 404).
3. **Registration & Resend OTP:** Register with a tester email → receive 6-digit OTP → verify via `/api/otp/email/verify`.
4. **Profile Wizard & Photo Upload:** Complete Steps 2–5, upload a profile photo (verify Cloudinary URL), and submit profile.
5. **Pastor Admin Verification:** Log in as `PASTOR_ADMIN`, approve the profile at `/admin/pending`, and verify it appears in `/search`.

---

## 11. Common Deployment Errors & Solutions

| Error | Cause | Solution |
|---|---|---|
| `CORS error` / missing `Access-Control-Allow-Origin` | `CLIENT_URL` doesn't match exact Railway frontend URL (or has trailing slash) | Set `CLIENT_URL=https://your-frontend.up.railway.app` without a trailing slash |
| `404` on page refresh (`/dashboard`, `/register`) | Static host not falling back to `index.html` | Ensure Frontend Start Command is `npm start` (`node server.js`) |
| `502` on `/api/auth/register` or `/api/otp/email/send` | `RESEND_API_KEY` invalid or sender domain unverified for other recipients | Verify domain at `resend.com/domains` and update `EMAIL_FROM` |
| `P1001` / `P1012` database error | `DATABASE_URL` missing or unreachable | Copy Railway/Neon `DATABASE_URL` into Backend Variables and run `prisma migrate deploy` |
| Refresh token cookie not persisting in production | Cross-site cookie blocked over HTTP | Ensure both Railway services use `https://` and `NODE_ENV=production` |
