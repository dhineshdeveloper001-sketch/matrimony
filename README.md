# Grace Christian Matrimony — Full-Stack Web Application

A production-ready Christian Matrimony platform managed by a **Pastor / Church Administrator**, built with **React (Vite + Tailwind CSS + Framer Motion)**, **Node.js + Express.js**, **PostgreSQL + Prisma ORM**, **Socket.IO**, **Razorpay / Manual UPI**, **Cloudinary**, and **PDFKit**.

---

## Architecture Overview

- **Frontend (`client/`)**: React 19, Vite, Tailwind CSS, Framer Motion, React Router v7, Axios (with automatic JWT refresh interceptor), Lucide Icons, Socket.IO Client.
- **Backend (`server/`)**: Express.js REST API, JWT access + rotating HTTP-only refresh tokens, bcrypt (cost 12), Zod validation, Helmet, CORS, rate limiting, magic-byte file verification, Socket.IO real-time messaging, PDFKit A4 biodata generator.
- **Database (`prisma/`)**: Normalized 24+ table PostgreSQL schema (`users`, `member_profiles`, `family_details`, `spiritual_details`, `education_details`, `career_details`, `partner_preferences`, `profile_photos`, `verification_documents`, `churches`, `denominations`, `memberships`, `payment_transactions`, `interests`, `matches`, `conversations`, `messages`, `shortlists`, `notifications`, `profile_reports`, `blocked_users`, `admin_audit_logs`, `user_consents`, `refresh_tokens`, `system_settings`, `saved_searches`, `otp_verifications`).

---

## Installation & Setup

### 1. Prerequisites
- **Node.js** >= 20
- **PostgreSQL** >= 15 (Local, Neon, or Supabase)

### 2. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` in the root directory (`d:\MATRIMONY\.env`) and configure:
- `DATABASE_URL` (PostgreSQL connection string)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `CHURCH_BENEFICIARY_NAME` & `CHURCH_UPI_ID`
- `CLOUDINARY_*` (optional; falls back to local `public_uploads/` in dev)
- `SMTP_*` (optional; falls back to console logging in dev)

### 4. Generate Prisma Client, Run Migrations & Seed Database
```bash
npm --prefix server run prisma:generate
npx prisma migrate dev --schema=prisma/schema.prisma --name init
node prisma/seed.js
```

Default seeded Pastor/Admin credentials (override via `.env`):
- **Email**: `pastor.admin@christianmatrimony.org`
- **Password**: `PastorAdmin@2026!`

### 5. Run Development Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

---

## Key Workflows & Security Controls

1. **Multi-Step Registration & Legal Age**:
   - Step 1: Account creation (`BRIDE`, `GROOM`, or `PARENT_GUARDIAN` with mandatory ward consent) + Mobile & Email OTP verification.
   - Steps 2–8: Basic details (enforces Indian legal marriage age: Bride >= 18, Groom >= 21), Education & Career, Christian Spiritual details (voluntary with explicit consent; private pastor contact never exposed publicly), Family details, Partner preferences, Magic-byte validated Photo & Private Document uploads, Review & Consents.
2. **Membership & Payment (₹1,000 / 365 Days)**:
   - Supports Razorpay Checkout + independent HMAC-SHA256 webhook verification (`/api/webhooks/razorpay`) with idempotency checks.
   - Optional Manual UPI QR mode configurable by Admin; requires UTR & Pastor/Admin verification (never auto-activated from screenshots).
   - Membership activates **only** when both payment is `SUCCESS` and profile is `APPROVED` by Pastor/Admin. Early renewals extend from existing `expiryDate`.
3. **Privacy & DPDP Act Compliance**:
   - Private documents stored in `private_uploads/` with Admin-only authenticated download.
   - Contact details hidden by default until mutual interest match + explicit sharing permission.
   - Member Settings includes JSON Data Export (`/api/profiles/me/export`) and Account Deletion/Deactivation (`/api/profiles/me`).

---

## API Reference

### Authentication (`/api/auth`)
- `POST /register` — Register Member or Parent/Guardian + send OTPs
- `POST /verify-otp` — Verify Mobile / Email / Password Reset OTP
- `POST /login` — Login with email or phone + password
- `POST /refresh` — Rotate refresh token & issue new access token
- `POST /logout` — Revoke refresh token
- `POST /forgot-password` / `POST /reset-password`
- `GET /me` — Current authenticated user summary

### Profiles & Biodata (`/api/profiles`, `/api/biodata`)
- `GET /profiles/me`, `PUT /profiles/me`, `POST /profiles/submit`
- `POST /profiles/upload-photo`, `DELETE /profiles/photo/:id`
- `POST /profiles/upload-document` (private storage)
- `GET /profiles/:id` (privacy-sanitized view)
- `GET /profiles/me/export`, `DELETE /profiles/me`
- `GET /biodata/me?includeBaptism=false&lang=en|ta` (A4 PDF download)

### Membership & Webhooks (`/api/membership`, `/api/webhooks`)
- `GET /membership`, `POST /membership/create-order`, `POST /membership/verify-payment`, `POST /membership/renew`, `POST /membership/manual-upi`
- `POST /webhooks/razorpay`, `POST /webhooks/cashfree`

### Search, Interests & Messaging (`/api/search`, `/api/interests`, `/api/messages`)
- `GET /search/featured`, `GET /search`, `GET /search/recommendations`, `GET/POST /search/saved`
- `POST /interests`, `GET /interests/received`, `GET /interests/sent`, `PUT /interests/:id/respond`, `GET /interests/matches`
- `GET/POST /interests/shortlist`, `POST /interests/report`, `POST /interests/block`
- `GET /messages/conversations`, `GET /messages/:conversationId`, `POST /messages`

### Pastor / Admin (`/api/admin` — `PASTOR_ADMIN` role only)
- `GET /admin/dashboard`, `GET /admin/analytics`
- `GET /admin/members`, `GET /admin/pending-profiles`, `GET /admin/members/:id`
- `GET /admin/documents/:docId/download`
- `PUT /admin/profiles/:id/approve`, `PUT /admin/profiles/:id/reject`, `PUT /admin/profiles/:id/request-correction`, `PUT /admin/profiles/:id/suspend`
- `GET /admin/payments`, `GET /admin/payments/export`, `PUT /admin/payments/:id/verify-manual`
- `GET/POST /admin/denominations`, `GET/POST /admin/churches`
- `GET /admin/reports`, `PUT /admin/reports/:id/resolve`
- `GET /admin/audit-logs`, `GET/PUT /admin/settings`

---

## Testing
```bash
npm --prefix server test
npm --prefix client run build
```
