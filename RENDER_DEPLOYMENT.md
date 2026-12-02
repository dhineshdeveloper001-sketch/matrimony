# Christian Matrimony — Render Deployment Guide

Complete guide for hosting **Grace Christian Matrimony** on **Render** (`onrender.com`) from a single GitHub repository (`https://github.com/dhineshdeveloper001-sketch/matrimony.git`).

---

## 1. Actual Repository Structure

```text
matrimony/
├── client/                  # React + Vite frontend (package.json + package-lock.json)
│   ├── dist/                # Vite production build output (publish path)
│   └── src/
├── server/                  # Node.js + Express backend (package.json + package-lock.json)
│   └── src/
│       ├── server.js        # Backend entrypoint (binds 0.0.0.0:$PORT)
│       └── app.js           # Express app (CORS, Helmet, rate limit, routes, /api/health, /api/ready)
├── prisma/                  # Prisma ORM schema, additive migrations, and seed script
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.js
├── render.yaml              # Render Blueprint (PostgreSQL + Backend Web Service + Frontend Static Site)
└── .env.example             # Backend environment variable template
```

---

## 2. Exact Render Service Settings

### A. Managed PostgreSQL (`christian-matrimony-db`)
- **Database Name:** `christian_matrimony`
- **Region:** `singapore` (must match Backend Web Service region)
- **Connection:** Uses Render's **Internal Database URL** automatically via `fromDatabase` in [render.yaml](file:///d:/MATRIMONY/render.yaml). *(If you prefer your existing external Neon PostgreSQL, replace `DATABASE_URL` with your Neon connection string.)*

### B. Backend Node.js Web Service (`christian-matrimony-api`)
- **Runtime:** `Node`
- **Region:** `singapore` (same region as PostgreSQL)
- **Root Directory:** `.` *(repository root, so `server/` can access `../prisma/schema.prisma`)*
- **Build Command:**
  ```bash
  npm --prefix server ci && npm --prefix server run build
  ```
  *(Installs `server/package-lock.json` dependencies and runs `prisma generate --schema=../prisma/schema.prisma`.)*
- **Start Command:**
  ```bash
  npm --prefix server run prisma:deploy && npm --prefix server start
  ```
  *(Safely applies pending migrations with `prisma migrate deploy`, then starts `node src/server.js` on `0.0.0.0:$PORT`.)*
- **Health Check Path:** `/api/health` *(and `/api/ready` verifies PostgreSQL reachability)*

### C. Frontend Static Site (`christian-matrimony-web`)
- **Runtime:** `Static Site`
- **Root Directory:** `client`
- **Build Command:**
  ```bash
  npm ci && npm run build
  ```
- **Publish Directory:** `dist`
- **Rewrite Rule (React Router SPA fallback):**
  - Source: `/*`
  - Destination: `/index.html`
  - Action: `Rewrite`

---

## 3. Environment Variables (Exact Names Used by Code)

### Backend Web Service (`christian-matrimony-api`)
| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | Set to `production` |
| `DATABASE_URL` | Yes | Auto-wired from `christian-matrimony-db` (Internal URL) |
| `CLIENT_URL` | Yes | Deployed Render frontend URL, e.g. `https://christian-matrimony-web.onrender.com` (no trailing slash) |
| `CORS_ORIGINS` | Optional | Comma-separated extra origins if needed |
| `JWT_ACCESS_SECRET` | Yes | Auto-generated in `render.yaml` *(Note: code uses `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`, not `JWT_SECRET`)* |
| `JWT_REFRESH_SECRET` | Yes | Auto-generated in `render.yaml` |
| `COOKIE_SECRET` | Yes | Auto-generated in `render.yaml` |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth Client ID for backend ID token verification *(Note: `GOOGLE_CLIENT_SECRET` is not required by `google-auth-library` ID token verification)* |
| `RESEND_API_KEY` | Yes | Resend send-only API key (`re_...`) |
| `EMAIL_FROM` | Yes | Verified sender email, e.g. `Grace Christian Matrimony <noreply@yourdomain.com>` |
| `OTP_LENGTH` | Yes | `6` |
| `OTP_EXPIRY_MINUTES` | Yes | `5` |
| `OTP_RESEND_COOLDOWN_SECONDS` | Yes | `60` |
| `OTP_MAX_ATTEMPTS` | Yes | `5` |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key (backend only) |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret (backend only) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay test/live key ID |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay webhook secret |

### Frontend Static Site (`christian-matrimony-web`)
| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Yes | Backend API URL, e.g. `https://christian-matrimony-api.onrender.com/api` |
| `VITE_GOOGLE_CLIENT_ID` | Yes | Public Google OAuth Client ID (must match `GOOGLE_CLIENT_ID` on backend) |

> **Security Rule:** Never place `DATABASE_URL`, `JWT_*`, `RESEND_API_KEY`, `CLOUDINARY_API_SECRET`, or `RAZORPAY_KEY_SECRET` in the frontend service.

---

## 4. Database Migration & Initial Seed

Migrations in `prisma/migrations/` run automatically on backend startup via:
```bash
npm --prefix server run prisma:deploy
```
*(Runs `npx prisma migrate deploy --schema=../prisma/schema.prisma` — non-destructive, preserves existing data.)*

To seed denominations, sample churches, system settings, and the initial `PASTOR_ADMIN` account **once** after the first deploy, open the Render Backend **Shell** tab and run:
```bash
node prisma/seed.js
```

---

## 5. Third-Party Service Configuration

### Google OAuth
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Edit your **OAuth 2.0 Client ID (Web application)**.
3. Under **Authorized JavaScript origins**, add:
   - `https://christian-matrimony-web.onrender.com` *(your exact Render frontend URL)*
   - `http://localhost:5173` and `http://localhost:5174` *(for local development)*
4. Set the same Client ID in `GOOGLE_CLIENT_ID` (backend) and `VITE_GOOGLE_CLIENT_ID` (frontend).

### Resend Domain Verification (Multiple Testers)
1. Open [Resend Domains](https://resend.com/domains) and add your domain.
2. Add the SPF, DKIM, and DMARC DNS records to your domain provider and click **Verify**.
3. Update `EMAIL_FROM` in Render Backend Environment Variables to `"Grace Christian Matrimony <noreply@yourdomain.com>"`.

### Cloudinary
1. Copy `Cloud Name`, `API Key`, and `API Secret` from your Cloudinary Dashboard into the Render Backend service variables.
2. Profile photos uploaded via `/api/profiles/upload-photo` are stored on Cloudinary and delivered with `f_auto,q_auto` optimization.

---

## 6. Deployment Order

1. Push your repository to GitHub (`main` branch).
2. In Render Dashboard, click **New + → Blueprint**, select `dhineshdeveloper001-sketch/matrimony`, and apply [render.yaml](file:///d:/MATRIMONY/render.yaml).
3. Enter the required secret/API variables (`GOOGLE_CLIENT_ID`, `RESEND_API_KEY`, `CLOUDINARY_*`, `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`).
4. Wait for `christian-matrimony-db` and `christian-matrimony-api` to become healthy (`/api/health` → `200`).
5. Copy the live URL of `christian-matrimony-web` into `CLIENT_URL` on `christian-matrimony-api` and trigger a manual deploy/restart on the backend.
6. Add the Render frontend URL to Google Cloud Console **Authorized JavaScript origins**.

---

## 7. Production Testing Checklist

- [ ] `GET https://<backend>.onrender.com/api/health` returns `200 OK`
- [ ] `GET https://<backend>.onrender.com/api/ready` returns `200 OK` (`database: "connected"`)
- [ ] Opening `https://<frontend>.onrender.com/` shows the welcome page with **Continue with Google**
- [ ] Refreshing `https://<frontend>.onrender.com/welcome` or `/dashboard` loads without `404`
- [ ] New Google user routes to `/welcome` → **Register Now** → completes 5-step profile → `/dashboard`
- [ ] Returning completed Google user routes directly to `/dashboard`
- [ ] Photo upload saves a `res.cloudinary.com` URL in PostgreSQL

---

## 8. Common Deployment Errors & Solutions

| Symptom | Cause | Fix |
|---|---|---|
| CORS blocked in browser | `CLIENT_URL` missing or has trailing `/` | Set `CLIENT_URL=https://<frontend>.onrender.com` with no trailing slash |
| `404` on browser refresh | Missing SPA rewrite rule on Static Site | Ensure `/* → /index.html` (`Rewrite`) is configured in `render.yaml` / Render Redirects |
| Google Sign-In popup fails (`origin_mismatch`) | Render frontend URL not added in Google Cloud Console | Add `https://<frontend>.onrender.com` to **Authorized JavaScript origins** |
| `502` when sending Email OTP to testers | Using `onboarding@resend.dev` without verified custom domain | Verify a domain on `resend.com/domains` and update `EMAIL_FROM` |
| Backend free tier slow first request | Render free Web Service spins down after 15 min inactivity | Wait ~30–50s on cold start or upgrade plan |
