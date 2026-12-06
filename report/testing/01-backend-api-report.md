# Backend API Test Report (Pest PHP)

**Generated:** 2026-12-06T15:25:49.230Z

## Summary

| Metric | Count |
|--------|-------|
| Total Tests | 44 |
| Passed | 44 |
| Failed | 0 |
| Skipped | 0 |
| Duration | 0.82s |

## All Scenarios

| Status | Scenario | Time |
|--------|----------|------|
| ✅ | 'Login & Logout' → login fails with 422 for missing credentials | 0.280s |
| ✅ | 'Register' → registration fails with 422 for weak password | 0.014s |
| ✅ | 'CSRF & SPA Handshake' → GET /sanctum/csrf-cookie returns 204 and sets XSRF-TOKEN cookie | 0.011s |
| ✅ | 'Register' → registration fails with 422 for duplicate email | 0.034s |
| ✅ | 'Forgot & Reset Password' → reset password works with valid token | 0.018s |
| ✅ | 'Register' → password is hashed in database | 0.018s |
| ✅ | 'Forgot & Reset Password' → reset password fails with mismatched confirmation | 0.008s |
| ✅ | 'Register' → registration fails with 422 for missing required fields | 0.006s |
| ✅ | 'Forgot & Reset Password' → reset password fails with expired token | 0.008s |
| ✅ | 'Forgot & Reset Password' → forgot password returns neutral response for unregistered email (prevents enumeration) | 0.007s |
| ✅ | 'Forgot & Reset Password' → forgot password sends reset email for active registered user | 0.009s |
| ✅ | 'Rate Limiting' → rate limiting applies per IP/email combination | 0.011s |
| ✅ | 'Rate Limiting' → excessive failed login attempts triggers 429 Too Many Requests | 0.019s |
| ✅ | 'CSRF & SPA Handshake' → stateful web origin receives CSRF cookie with SameSite=Lax | 0.006s |
| ✅ | 'Register' → successful registration returns 201 and creates pending user | 0.009s |
| ✅ | 'Register' → mass assignment protection ignores role, status, and is_admin fields | 0.008s |
| ✅ | 'Login & Logout' → successful login returns 200 and issues Sanctum token | 0.011s |
| ✅ | 'Login & Logout' → login fails with 401 for incorrect password | 0.009s |
| ✅ | 'Login & Logout' → logout revokes token and subsequent requests return 401 | 0.016s |
| ✅ | 'Sanctum Security' → api/user returns 401 without session or token | 0.006s |
| ✅ | 'Sanctum Security' → api/user returns user data with valid Sanctum authentication | 0.017s |
| ✅ | 'Sanctum Security' → CORS allows configured frontend origin and rejects unknown origins | 0.006s |
| ✅ | 'Sanctum Security' → Referer/Origin validation for Sanctum stateful domains does not leak internal errors | 0.007s |
| ✅ | 'Post CRUD - Create' → create post fails with 401 for unauthenticated user | 0.010s |
| ✅ | 'Post CRUD - Update' → unauthenticated user cannot update post (401) | 0.019s |
| ✅ | 'Post CRUD - Delete' → unauthenticated user cannot delete post (401) | 0.009s |
| ✅ | 'Post CRUD - Create' → authenticated user can create a post | 0.013s |
| ✅ | 'Post CRUD - Delete' → user can delete their own post | 0.021s |
| ✅ | 'Post CRUD - Server-side Pagination' → pagination meta contains correct structure | 0.025s |
| ✅ | 'Post CRUD - Create' → create post fails with 422 for missing title | 0.009s |
| ✅ | 'Post CRUD - Create' → create post fails with 422 for missing content | 0.009s |
| ✅ | 'Post CRUD - Create' → mass assignment protection on create ignores user_id | 0.012s |
| ✅ | 'Post CRUD - Read' → authenticated user can list their own posts with mine=1 pagination | 0.017s |
| ✅ | 'Post CRUD - Read' → pagination respects per_page parameter | 0.017s |
| ✅ | 'Post CRUD - Read' → user can view post detail and gets 404 for nonexistent post | 0.013s |
| ✅ | 'Post CRUD - Read' → public listing works and unauthenticated mine=1 returns empty data | 0.011s |
| ✅ | 'Post CRUD - Read' → public listing only shows published and due scheduled posts, never drafts or future scheduled | 0.014s |
| ✅ | 'Post CRUD - Update' → user can update their own post | 0.014s |
| ✅ | 'Post CRUD - Update' → update fails with 422 for empty title | 0.011s |
| ✅ | 'Post CRUD - Update' → user cannot update other users post (403) | 0.011s |
| ✅ | 'Post CRUD - Update' → mass assignment protection on update ignores user_id | 0.012s |
| ✅ | 'Post CRUD - Delete' → user cannot delete other users post (403) | 0.010s |
| ✅ | 'Post CRUD - Server-side Pagination' → links contain proper pagination URLs | 0.019s |
| ✅ | 'Post CRUD - Server-side Pagination' → empty page returns empty data with correct meta | 0.009s |

