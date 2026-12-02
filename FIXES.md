# FIXES.md — Per-Cluster Summary & Verification

## Cluster 1: Admin Security, Concurrency & Pagination (`H-01`, `H-03`, `L-01`)
- **Files:** `server/src/controllers/adminController.js`
- **Root Cause & Fix:**
  - `H-01`: Hardened `downloadPrivateDocument` with `path.basename(doc.storagePath)` and a `path.resolve` boundary check (`filePath.startsWith(baseDir + path.sep)`) to prevent path traversal.
  - `H-03`: Wrapped `approveProfile` profile status & verification update in `prisma.$transaction`.
  - `L-01`: Added bounded `page` + `limit` (capped at `100`) pagination to `listPayments` and `getAuditLogs`.
- **Verification:** `npm.cmd --prefix d:\MATRIMONY\server test` (all 24 tests passing).

## Cluster 2: Cloudinary Asset Cleanup & Image Optimization (`H-02`, `M-03`)
- **Files:** `server/src/services/uploadService.js`, `server/src/controllers/profileController.js`, `client/src/components/ProfileCard.jsx`
- **Root Cause & Fix:**
  - `H-02`: Added `deleteProfilePhotoAsset(publicId)` to delete Cloudinary/local image assets when `deletePhoto` removes a `ProfilePhoto` row.
  - `M-03`: Added `optimizeImageUrl` (`f_auto,q_auto,w_600`) for Cloudinary URLs and explicit `width={400}` / `height={240}` attributes on `ProfileCard` images to prevent CLS.
- **Verification:** `npm.cmd --prefix d:\MATRIMONY\client run build` + `npm.cmd --prefix d:\MATRIMONY\server test`.

## Cluster 3: Frontend Code Splitting & Request Abort (`M-01`, `M-04`)
- **Files:** `client/src/App.jsx`, `client/src/pages/Search/FindMatchesPage.jsx`
- **Root Cause & Fix:**
  - `M-01`: Replaced eager route imports in `App.jsx` with `React.lazy` + `Suspense` (keeping `LandingPage` eager for fast initial paint).
  - `M-04`: Added `AbortController` cleanup in `FindMatchesPage.jsx` `useEffect` so unmounted fetches abort cleanly.
- **Verification:** `npm.cmd --prefix d:\MATRIMONY\client run build` (initial chunk reduced from `631.91 kB` — see build output).

## Cluster 4: Backend Readiness & Graceful Shutdown (`M-02`)
- **Files:** `server/src/app.js`, `server/src/server.js`, `server/tests/api.test.js`
- **Root Cause & Fix:**
  - Added `GET /api/ready` (`SELECT 1` DB reachability check, returning `200` or `503`).
  - Added structured JSON startup/shutdown/job logs (no PII/secrets) and `SIGTERM`/`SIGINT` graceful shutdown (`io.close`, `server.close`, `prisma.$disconnect`).
- **Verification:** `GET /api/ready` tested in `server/tests/api.test.js`; `node --check` passed on `server/src/server.js`.
