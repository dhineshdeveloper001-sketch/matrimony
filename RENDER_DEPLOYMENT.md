# Christian Matrimony — Single Render Web Service Deployment Guide

Complete guide for deploying **Grace Christian Matrimony** as **ONE Render Node.js Web Service** (Express serving both `/api/*` and the built React + Vite `client/dist` frontend) with a managed **PostgreSQL** database.

GitHub Repository: `https://github.com/dhineshdeveloper001-sketch/matrimony.git` (Branch: `main`)

---

## 1. Discovered Repository Architecture

```text
matrimony/
├── client/                  # React + Vite frontend (package.json + package-lock.json)
│   ├── dist/                # Vite production build output (served by Express in production)
│   └── src/
├── server/                  # Node.js + Express backend (package.json + package-lock.json)
│   └── src/
│       ├── server.js        # Express + Socket.IO entrypoint (0.0.0.0:$PORT)
│       └── app.js           # Express app (Helmet CSP, CORS, /api/*, client/dist SPA fallback)
├── prisma/                  # Prisma ORM schema, additive migrations, seed.js
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.js
├── render.yaml              # Render Blueprint (1 Web Service + 1 PostgreSQL Database)
└── .env.example             # Environment variable template
```

---

## 2. Exact Render Configuration (ONE Web Service)

1. **PostgreSQL Database (`christian-matrimony-db`)**
   - Managed PostgreSQL in the **same region** as the Web Service (e.g., `Oregon (US West)`).
   - Connected via Render's Internal Database URL (`DATABASE_URL`).

2. **Web Service (`christian-matrimony-app`)**
   - **Runtime:** `Node`
   - **Branch:** `main`
   - **Root Directory:** *(leave blank — repository root `.`)*
   - **Build Command:**
     ```bash
     npm --prefix server ci && npm --prefix server run build && npm --prefix client ci && npm --prefix client run build
     ```
   - **Start Command:**
     ```bash
     npm --prefix server run prisma:deploy && npm --prefix server start
     ```
   - **Health Check Path:** `/api/health`

---

## 3. Required Environment Variables

Add all variables below to the **single Web Service (`christian-matrimony-app`)**:

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `DATABASE_URL` | Yes | Internal Render PostgreSQL URL (or Neon PostgreSQL URL) |
| `CLIENT_URL` | Yes | Your Render Web Service URL, e.g. `https://christian-matrimony-app.onrender.com` (no trailing `/`) |
| `JWT_ACCESS_SECRET` | Yes | Strong random secret (click **Generate** on Render) |
| `JWT_REFRESH_SECRET` | Yes | Strong random secret (click **Generate** on Render) |
| `COOKIE_SECRET` | Yes | Strong random secret (click **Generate** on Render) |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth Client ID (backend ID token verification) |
| `VITE_GOOGLE_CLIENT_ID` | Yes | Same Google OAuth Client ID (baked into Vite build; public ID only) |
| `RESEND_API_KEY` | Yes | Resend send-only API key (`re_...`) |
| `EMAIL_FROM` | Yes | Verified sender email, e.g. `Grace Christian Matrimony <noreply@yourdomain.com>` |
| `OTP_LENGTH` | Yes | `6` |
| `OTP_EXPIRY_MINUTES` | Yes | `5` |
| `OTP_RESEND_COOLDOWN_SECONDS` | Yes | `60` |
| `OTP_MAX_ATTEMPTS` | Yes | `5` |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key (backend only) |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret (backend only) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay webhook secret |
| `PAYMENT_SANDBOX_ENABLED` | Yes | `false` in production (only `true` for local/test payment verification) |
| `SUBSCRIPTION_TEST_MODE` | Yes | `false` in production (only `true` for temporary test activations) |

> **Note:** `VITE_API_URL` is **not required** for single-service hosting because `client/src/services/api.js` automatically uses same-origin `/api` in production.

---

## 4. Database Migrations & Initial Seed

Migrations in `prisma/migrations/` run automatically on every start via:
```bash
npm --prefix server run prisma:deploy
```
To seed initial denominations, sample churches, system settings, and the initial `PASTOR_ADMIN` account **once** after the first deploy, run:
```bash
node prisma/seed.js
```

---

## 5. Google OAuth, Resend & Cloudinary Setup

- **Google OAuth:** In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), add `https://<your-app>.onrender.com` to **Authorized JavaScript origins** (alongside `http://localhost:5173` and `http://localhost:5174` for local dev).
- **Resend:** Verify your custom domain at [Resend Domains](https://resend.com/domains) and set `EMAIL_FROM` so OTP emails deliver to all testers.
- **Cloudinary:** Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` on the backend service.

---

## 6. Verification Checklist

1. `GET https://<your-app>.onrender.com/api/health` → `200 OK`
2. `GET https://<your-app>.onrender.com/api/ready` → `200 OK` (`database: "connected"`)
3. `GET https://<your-app>.onrender.com/api/nonexistent` → `404` JSON (`ROUTE_NOT_FOUND`, never `index.html`)
4. Browser refresh on `/`, `/welcome`, `/dashboard`, `/search`, `/admin/dashboard` → loads React app cleanly
5. Continue with Google → `/welcome` → **Register Now** → completes profile → `/dashboard`
6. Returning completed Google user → goes directly to `/dashboard`
