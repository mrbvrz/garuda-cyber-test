# Frontend E2E Test Report (Playwright)

**Generated:** 2026-12-06T15:25:49.230Z

## Summary

| Metric | Count |
|--------|-------|
| Total Tests | 22 |
| Passed | 22 |
| Failed | 0 |
| Skipped | 0 |
| Duration | 57.1s |

## All Scenarios

| Status | Scenario | Time |
|--------|----------|------|
| ✅ | Admin User Management, History Logs & RBAC → admin can view, search, filter, invite, and delete disposable user on /dashboard/users, and view /dashboard/history | 5.06s |
| ✅ | Admin User Management, History Logs & RBAC → non-admin author cannot access /dashboard/users or /dashboard/history and sidebar hides admin links | 2.43s |
| ✅ | Complete Auth Flow & SWR Revalidation → register -> login -> dashboard SWR -> logout clears cache | 3.88s |
| ✅ | Complete Auth Flow & SWR Revalidation → auth left panel auto-advances with indicator-only bottom-right pills and resets validation on route return | 7.33s |
| ✅ | Error Handling: Validation & Rate Limit → displays 422 validation error from Laravel without crashing SWR | 0.89s |
| ✅ | Error Handling: Validation & Rate Limit → displays 429 rate limit error cleanly without runtime crash | 2.04s |
| ✅ | Route Protection & Session Expiry → redirects to login when accessing dashboard without auth | 0.63s |
| ✅ | Route Protection & Session Expiry → redirects to login without infinite revalidation loop when token becomes invalid | 1.07s |
| ✅ | Cookie & Storage Security Audit → sanctum csrf-cookie sets XSRF-TOKEN and no passwords are stored in browser storage | 0.90s |
| ✅ | SWR Focus Revalidation → focus event triggers SWR revalidation without runtime errors | 1.74s |
| ✅ | Editorial UI & Visibility Rules → public /posts only shows published articles and matches dashboard theme | 0.83s |
| ✅ | Editorial UI & Visibility Rules → /dashboard/posts supports column sorting, unclipped white filter menu, and no indicator chips | 2.45s |
| ✅ | Editorial UI & Visibility Rules → /dashboard/posts/create renders updated editor layout, subtitle, and conditional schedule | 5.30s |
| ✅ | Dashboard Overview, Global Search, About & Profile → dashboard overview renders KPI cards, charts, global search modal, sidebar toggle, and about/404 routes | 5.76s |
| ✅ | Dashboard Overview, Global Search, About & Profile → /dashboard/profile supports bio update/restore, tab switching, password validation, and login history | 1.62s |
| ✅ | Dashboard Overview, Global Search, About & Profile → /dashboard/profile can upload, crop 1:1, save, and reset avatar image without CSP errors | 1.31s |
| ✅ | Full Editorial Lifecycle, Editor Modes, Preview & RBAC → create published article with HTML toggle + metadata -> verify on /posts -> schedule -> preview -> delete | 4.67s |
| ✅ | Full Editorial Lifecycle, Editor Modes, Preview & RBAC → non-owner author receives 403 when trying to edit another author post but can open read-only preview, and 404 for missing post | 1.55s |
| ✅ | Public Journal & Recovery Pages → root / renders 1-page full-screen home without footer or blog list, and /posts serves published archive | 3.56s |
| ✅ | Public Journal & Recovery Pages → /posts/999999 displays 404 article not found state cleanly | 0.50s |
| ✅ | Public Journal & Recovery Pages → /forget-password handles validation and shows confirmation state on valid email | 1.73s |
| ✅ | Public Journal & Recovery Pages → /reset-password and /activate-account handle missing or invalid tokens gracefully | 0.57s |

