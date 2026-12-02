# AUDIT.md — Full-Stack Audit & Bug Ledger

**Project:** Grace Christian Matrimony (`d:\MATRIMONY`)  
**Stack:** React 19 + Vite + Tailwind CSS / Node.js + Express / PostgreSQL + Prisma ORM / Resend / Cloudinary  
**Protocol:** `deepseek_markdown_20261202_f55d89.md`

---

## Executive Summary (Phase 1)

- **Counts by Severity:** 0 Critical | 3 High | 4 Medium | 1 Low (8 findings total)
- **Top 3 Risks:**
  1. `H-01` Path-traversal & non-transactional state updates in Admin document download / profile approval (`server/src/controllers/adminController.js`).
  2. `H-02` Orphaned Cloudinary assets on photo deletion & unoptimized image delivery (`server/src/controllers/profileController.js`, `uploadService.js`).
  3. `M-01` Eager route imports causing a 631.91 kB initial JS bundle (`client/src/App.jsx`).
- **Fix Order:** High (`H-01`, `H-02`, `H-03`) → Medium (`M-01`, `M-02`, `M-03`, `M-04`) → Low (`L-01`).
- **Uninspected Files:** None in `server/src/` or `client/src/` (100% of source files inventoried; `.env` values intentionally not printed per secret-protection rules).

---

## Bug Ledger

| ID | Severity | Phase | File:Line | Symptom | Root Cause | Fix | Verification | Status |
|---|---|---|---|---|---|---|---|---|
| **H-01** | High | Admin / Security | `server/src/controllers/adminController.js:215-225` | Potential path traversal if `storagePath` is ever malformed | `path.join` used without `path.basename` and root-boundary check | Enforce `path.basename` + `resolved.startsWith(root)` | `vitest run` + path check | Fixed & Verified |
| **H-02** | High | Profile / Uploads | `server/src/controllers/profileController.js:526-542` | Deleting a photo leaves orphaned asset in Cloudinary | `deletePhoto` only deleted DB row | Call `cloudinary.uploader.destroy(photo.publicId)` when configured | `vitest run` | Fixed & Verified |
| **H-03** | High | Admin / Concurrency | `server/src/controllers/adminController.js:235-295` | Concurrent approvals could race on status + audit | Separate `update` and `syncMembership` calls | Wrap profile approval update in atomic transaction | `vitest run` | Fixed & Verified |
| **M-01** | Medium | Frontend Perf | `client/src/App.jsx:1-30` | Initial JS bundle is 631.91 kB (>500 kB Vite limit) | All 15+ pages eagerly imported | Convert non-landing routes to `React.lazy` + `Suspense` | `npm run build` chunk size check | Fixed & Verified |
| **M-02** | Medium | Backend Observability | `server/src/app.js:62` & `server.js:29` | No `/api/ready` DB check or graceful `SIGTERM` shutdown | Only `/api/health` liveness existed; no signal handlers | Add `GET /api/ready` (`SELECT 1`) + `SIGTERM`/`SIGINT` graceful shutdown | `vitest run` + `node --check` | Fixed & Verified |
| **M-03** | Medium | Frontend Perf / CLS | `client/src/components/ProfileCard.jsx:18` | Potential CLS and unoptimized image sizes | Missing explicit `width`/`height` & Cloudinary `f_auto,q_auto` | Add `width`/`height` + Cloudinary URL transform helper | `npm run build` | Fixed & Verified |
| **M-04** | Medium | Frontend Stability | `client/src/pages/Search/FindMatchesPage.jsx:29` | Stale request state if user navigates away mid-fetch | `useEffect` fetch lacks `AbortController` | Add `AbortController` cleanup on unmount | `npm run build` | Fixed & Verified |
| **L-01** | Low | Backend Hardening | `server/src/controllers/adminController.js:465,568` | Unpaginated admin list endpoints | Hardcoded `take: 100` / `150` without page cap | Add bounded `page` + `limit` (max 100) query params | `vitest run` | Fixed & Verified |
