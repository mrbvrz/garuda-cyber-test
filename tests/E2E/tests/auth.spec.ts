import { test, expect, Request } from '@playwright/test';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Seeded active user from DatabaseSeeder
const ACTIVE_USER = {
  name: 'Hasan Suryaman',
  email: 'suryaman@hsrtech.id',
  password: 'Pekanbaru@123',
};

test.describe('Complete Auth Flow & SWR Revalidation', () => {
  test('register -> login -> dashboard SWR -> logout clears cache', async ({ page }) => {
    const apiCalls: Request[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/')) {
        apiCalls.push(request);
      }
    });

    // 1. Register new author account (creates pending_approval user)
    const uniqueEmail = `e2e.${Date.now()}@hsrtech.id`;
    await page.goto(`${FRONTEND_URL}/register`);
    await expect(page).toHaveURL(/\/register/);

    await page.fill('input[name="name"]', 'E2E Author');
    await page.fill('input[name="email"]', uniqueEmail);
    await page.fill('input[name="password"]', 'SecurePass#2026!');
    await page.fill('input[name="password_confirmation"]', 'SecurePass#2026!');

    const registerResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/register') && res.request().method() === 'POST',
    );
    await page.click('button[type="submit"]');
    const regResp = await registerResponsePromise;
    expect(regResp.status()).toBe(201);

    // 2. Navigate to login with active seeded user
    await page.goto(`${FRONTEND_URL}/login`);
    await expect(page).toHaveURL(/\/login/);

    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', ACTIVE_USER.password);

    const loginResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/login') && res.request().method() === 'POST',
    );
    await page.click('button[type="submit"]');
    const loginResp = await loginResponsePromise;
    expect(loginResp.status()).toBe(200);

    // 3. Should redirect to /dashboard and fetch stats via SWR
    await page.waitForURL(/\/dashboard/);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('main').getByText(/Meja Redaksi HSR/i).first()).toBeVisible({ timeout: 10000 });

    // Verify Accept: application/json header on API calls
    expect(apiCalls.length).toBeGreaterThan(0);
    for (const call of apiCalls) {
      expect(call.headers()['accept']).toContain('application/json');
    }

    // Wait for SWR stats request to complete
    await page.waitForSelector('text=/pembacaan tercatat/i', { timeout: 10000 });

    // Verify Tentang menu exists below Artikel, Pengaturan is removed, and /dashboard/about works
    await expect(page.locator('nav[aria-label="Menu dashboard"] a:has-text("Tentang")')).toBeVisible();
    await expect(page.locator('nav[aria-label="Menu dashboard"] a:has-text("Pengaturan")')).toHaveCount(0);
    await page.click('nav[aria-label="Menu dashboard"] a:has-text("Tentang")');
    await page.waitForURL(/\/dashboard\/about/);
    await expect(page.getByRole('heading', { name: 'Tentang Aplikasi HSR Blog' })).toBeVisible();

    // 4. Trigger logout via account menu + confirmation modal
    await page.click('button[aria-label="Buka menu akun"]');
    await page.getByRole('menuitem', { name: 'Keluar' }).click();

    const logoutResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/logout') && res.request().method() === 'POST',
    );
    await page.click('#dashboard-logout-modal button:has-text("Ya, keluar")');
    const logoutResp = await logoutResponsePromise;
    expect(logoutResp.status()).toBe(200);

    // 5. Should redirect to /login and clear auth state
    await page.waitForURL(/\/login/);
    await expect(page).toHaveURL(/\/login/);

    const tokenAfterLogout = await page.evaluate(() => window.localStorage.getItem('hsr_token'));
    expect(tokenAfterLogout).toBeNull();

    // 6. Visiting /dashboard again redirects to /login
    await page.goto(`${FRONTEND_URL}/dashboard`);
    await page.waitForURL(/\/login/);
  });

  test('auth left panel auto-advances with indicator-only bottom-right pills and resets validation on route return', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);

    const aside = page.locator('aside[aria-label="Informasi ruang menulis HSRTECH"]');
    await expect(aside).toBeVisible({ timeout: 10000 });
    await expect(aside).not.toContainText('Vol. 01');
    await expect(aside).not.toContainText(/jurnal|arsip|rekayasa/i);
    await expect(aside).not.toContainText('01 / 05');
    await expect(aside.getByRole('button', { name: 'Teks berikutnya' })).toHaveCount(0);
    await expect(aside.getByRole('button', { name: 'Teks sebelumnya' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Isi akun demo' })).toHaveCount(0);
    await expect(page.locator('text=suryaman@hsrtech.id · Pekanbaru@123')).toHaveCount(0);
    await expect(page.locator('button[data-theme-mode]')).toHaveCount(1);
    await expect(page.getByRole('group', { name: 'Pilih skema warna tampilan' })).toHaveCount(0);

    // Login submit button renders an icon
    const loginSubmit = page.getByRole('button', { name: 'Masuk sekarang' });
    await expect(loginSubmit).toBeVisible();
    await expect(loginSubmit.locator('svg')).toHaveCount(1);

    // Initial slide 1 auto-advances after 5s when pointer is outside aside
    await expect(aside).toContainText('Tulis dan rapikan draf sebelum tayang');
    await expect(aside).toContainText('Atur waktu terbit setiap tulisan', { timeout: 8000 });

    // Indicator pills positioned inside left panel can jump directly to slide 4
    await aside.getByRole('button', { name: 'Pilih teks 4 dari 5' }).click();
    await expect(aside).toContainText('Bagikan tulisan dengan tautan pendek');

    // Verify smooth Tab order on /login: email -> password -> submit button
    const loginEmail = page.locator('input[name="email"]');
    const loginPassword = page.locator('input[name="password"]');
    await loginEmail.focus();
    await page.keyboard.press('Tab');
    await expect(loginPassword).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(loginSubmit).toBeFocused();

    // Trigger validation error on /login before navigating away
    await loginSubmit.click();
    await expect(page.locator('#email-error')).toBeVisible();

    // Navigating to /register keeps slide 4 intact, Register button has icon, and Tab flows cleanly
    await page.getByRole('link', { name: 'Daftar penulis' }).click();
    await page.waitForURL(/\/register/);
    await expect(aside).toContainText('Bagikan tulisan dengan tautan pendek');
    const registerSubmit = page.getByRole('button', { name: 'Buat akun baru' });
    await expect(registerSubmit.locator('svg')).toHaveCount(1);

    await page.locator('input[name="name"]').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="email"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="password"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="password_confirmation"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(registerSubmit).toBeFocused();

    // Returning back to /login clears stale validation errors immediately on arrival
    await page.getByRole('link', { name: 'Masuk', exact: true }).click();
    await page.waitForURL(/\/login/);
    await expect(page.locator('#email-error')).toHaveCount(0);
    await expect(page.locator('#password-error')).toHaveCount(0);

    // Verify Tab order on /forget-password and /reset-password
    await page.goto(`${FRONTEND_URL}/forget-password`);
    await page.locator('input[name="email"]').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Kirim tautan pemulihan' })).toBeFocused();

    await page.goto(`${FRONTEND_URL}/reset-password?token=dummy-token&email=suryaman%40hsrtech.id`);
    await page.locator('input[name="password"]').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="password_confirmation"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Simpan Kata Sandi Baru' })).toBeFocused();
  });
});

test.describe('Error Handling: Validation & Rate Limit', () => {
  test('displays 422 validation error from Laravel without crashing SWR', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${FRONTEND_URL}/register`);

    // Duplicate email triggers Laravel 422
    await page.fill('input[name="name"]', 'Duplicate User');
    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', 'SecurePass#2026!');
    await page.fill('input[name="password_confirmation"]', 'SecurePass#2026!');

    const responsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/register') && res.request().method() === 'POST',
    );
    await page.click('button[type="submit"]');
    const response = await responsePromise;
    expect(response.status()).toBe(422);

    await expect(page.locator('text=/email|sudah digunakan|terdaftar/i').first()).toBeVisible({ timeout: 5000 });
    expect(pageErrors).toHaveLength(0);
  });

  test('displays 429 rate limit error cleanly without runtime crash', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${FRONTEND_URL}/login`);
    const targetEmail = `ratelimit.${Date.now()}@hsrtech.id`;
    let saw429 = false;

    for (let i = 0; i < 6; i++) {
      await page.fill('input[name="email"]', targetEmail);
      await page.fill('input[name="password"]', 'WrongPass123!');

      const resPromise = page.waitForResponse(
        (res) => res.url().includes('/api/login') && res.request().method() === 'POST',
      );
      await page.click('button[type="submit"]');
      const res = await resPromise;

      if (res.status() === 429) {
        saw429 = true;
        await expect(page.locator('text=/Terlalu Banyak Permintaan|Tunggu/i').first()).toBeVisible({ timeout: 5000 });
        break;
      }
    }

    expect(saw429).toBe(true);
    expect(pageErrors).toHaveLength(0);
  });
});

test.describe('Route Protection & Session Expiry', () => {
  test('redirects to login when accessing dashboard without auth', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.evaluate(() => window.localStorage.clear());

    await page.goto(`${FRONTEND_URL}/dashboard`);
    await page.waitForURL(/\/login/);
    await expect(page).toHaveURL(/\/login/);
  });

  test('redirects to login without infinite revalidation loop when token becomes invalid', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', ACTIVE_USER.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    // Simulate expired/invalidated token while on dashboard
    await page.evaluate(() => {
      window.localStorage.removeItem('hsr_token');
      window.localStorage.removeItem('hsr_user');
    });

    await page.reload();
    await page.waitForURL(/\/login/, { timeout: 10000 });

    const navCount = await page.evaluate(() => performance.getEntriesByType('navigation').length);
    expect(navCount).toBeLessThanOrEqual(3);
  });
});

test.describe('Cookie & Storage Security Audit', () => {
  test('sanctum csrf-cookie sets XSRF-TOKEN and no passwords are stored in browser storage', async ({ page }) => {
    // Verify backend CSRF cookie attributes directly
    const csrfRes = await page.request.get(`${BACKEND_URL}/sanctum/csrf-cookie`);
    expect(csrfRes.status()).toBe(204);
    const setCookie = csrfRes.headers()['set-cookie'] || '';
    expect(setCookie).toContain('XSRF-TOKEN=');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');

    // Login and inspect storage
    await page.goto(`${FRONTEND_URL}/login`);
    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', ACTIVE_USER.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    const storageAudit = await page.evaluate(() => {
      const localEntries: Record<string, string> = {};
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key) localEntries[key] = window.localStorage.getItem(key) || '';
      }
      const sessionEntries: Record<string, string> = {};
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i);
        if (key) sessionEntries[key] = window.sessionStorage.getItem(key) || '';
      }
      return { localEntries, sessionEntries };
    });

    // No raw passwords in storage
    const serialized = JSON.stringify(storageAudit);
    expect(serialized).not.toContain(ACTIVE_USER.password);
    expect(Object.keys(storageAudit.sessionEntries)).toHaveLength(0);
  });
});

test.describe('SWR Focus Revalidation', () => {
  test('focus event triggers SWR revalidation without runtime errors', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', ACTIVE_USER.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    const statsPromise = page.waitForResponse(
      (res) => res.url().includes('/api/stats/') && res.status() === 200,
    );

    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('focus'));
    });

    const statsRes = await statsPromise;
    expect(statsRes.status()).toBe(200);
    await expect(page.getByRole('main').getByText(/Meja Redaksi HSR/i).first()).toBeVisible();
  });
});

test.describe('Editorial UI & Visibility Rules', () => {
  test('public /posts only shows published articles and matches dashboard theme', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/posts`);
    await expect(page.getByRole('heading', { level: 1, name: 'Daftar Artikel Terbit' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Draf' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Terjadwal' })).toHaveCount(0);
    await expect(page.locator('article .badge:has-text("Draf")')).toHaveCount(0);
    await expect(page.locator('article .badge:has-text("Terjadwal")')).toHaveCount(0);
  });

  test('/dashboard/posts supports column sorting, unclipped white filter menu, and no indicator chips', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', ACTIVE_USER.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    await page.goto(`${FRONTEND_URL}/dashboard/posts`);
    await expect(page.getByRole('heading', { name: 'Artikel' })).toBeVisible({ timeout: 10000 });

    // Verify all 7 sortable column headers exist and no visible "Aksi" header text
    for (const col of ['Judul artikel', 'Penulis', 'Status', 'Dibaca', 'Kepemilikan', 'Ditambahkan', 'Publikasi']) {
      const btn = page.locator('thead th button', { hasText: col });
      await expect(btn).toBeVisible();
    }
    await expect(page.locator('tbody tr').first()).toContainText('@');
    await expect(page.locator('thead th', { hasText: /^Aksi$/ })).toHaveCount(1);
    await expect(page.locator('thead th span.sr-only', { hasText: 'Aksi' })).toHaveCount(1);

    // Click 'Dibaca' sort twice to verify asc/desc state toggles
    const viewsHeader = page.locator('thead th', { hasText: 'Dibaca' });
    await viewsHeader.locator('button').click();
    await expect(viewsHeader).toHaveAttribute('aria-sort', 'ascending');
    await viewsHeader.locator('button').click();
    await expect(viewsHeader).toHaveAttribute('aria-sort', 'descending');

    // Open Filter popover and verify it is visible and unclipped even when filtered down
    await page.click('button:has-text("Filter")');
    const dialog = page.getByRole('dialog', { name: 'Menu filter artikel' });
    await expect(dialog).toBeVisible();

    // Select 'Milik saya' and 'Terbit' to narrow rows, ensure dialog remains fully inside viewport & unclipped
    await dialog.getByRole('radio', { name: 'Milik saya' }).click();
    await dialog.getByRole('radio', { name: 'Terbit' }).click();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThan(200);
    await dialog.getByRole('button', { name: 'Selesai' }).click();

    // Verify old indicator badges ("Status: Terbit", "Milik saya") and top summary count are NOT rendered
    await expect(page.locator('search + div .badge')).toHaveCount(0);
    await expect(page.locator('text=/Menampilkan .* artikel/')).toHaveCount(0);
  });

  test('/dashboard/posts/create renders updated editor layout, subtitle, and conditional schedule', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.fill('input[name="email"]', ACTIVE_USER.email);
    await page.fill('input[name="password"]', ACTIVE_USER.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    await page.goto(`${FRONTEND_URL}/dashboard/posts/create`);
    await expect(page.getByRole('heading', { name: 'Tulis artikel baru' })).toBeVisible({ timeout: 10000 });

    // Removed header texts
    await expect(page.locator('text=Editor Naskah Redaksi')).toHaveCount(0);
    await expect(page.locator('text=/HSR Blog · (POST|PUT)/')).toHaveCount(0);

    // Subtitle field present below title
    await expect(page.locator('input[name="subtitle"]')).toBeVisible();

    // H2 button should not have "Subjudul" label
    await expect(page.getByRole('button', { name: 'Heading 2 (H2)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Heading 2 (H2)' })).not.toContainText('Subjudul');

    // Status cards & conditional schedule picker
    const statusGroup = page.getByRole('radiogroup', { name: 'Pilih status publikasi artikel' });
    await expect(statusGroup.getByRole('radio', { name: /^Terbit/ })).toBeVisible();
    await expect(statusGroup.getByRole('radio', { name: /^Draft/ })).toBeVisible();
    await expect(statusGroup.getByRole('radio', { name: /^Terjadwal/ })).toBeVisible();
    await expect(page.locator('text=Tanggal & waktu publikasi')).toHaveCount(0);

    await statusGroup.getByRole('radio', { name: /^Terjadwal/ }).click();
    await expect(page.locator('text=Tanggal & waktu publikasi')).toBeVisible();

    // Link and Image toolbar buttons open modals
    await page.getByRole('button', { name: 'Sisipkan tautan' }).click();
    await expect(page.getByRole('heading', { name: 'Sisipkan tautan' })).toBeVisible();
    await page.locator('dialog[open] button:has-text("Batal")').click();

    await page.getByRole('button', { name: 'Sisipkan gambar' }).click();
    await expect(page.getByRole('heading', { name: 'Sisipkan gambar' })).toBeVisible();
    await page.locator('dialog[open] button:has-text("Batal")').click();

    // Delete card must NOT be shown in create mode
    await expect(page.locator('aside h3:has-text("Hapus artikel")')).toHaveCount(0);

    // Create a temporary draft post, open it in edit mode, verify bottom-right delete card & delete it
    const tempTitle = `E2E Delete Card ${Date.now()}`;
    await page.fill('input[name="title"]', tempTitle);
    await statusGroup.getByRole('radio', { name: /^Draft/ }).click();
    await page.locator('[contenteditable="true"]').click();
    await page.keyboard.type('Konten sementara untuk memverifikasi card hapus di halaman edit artikel.');
    await page.getByRole('button', { name: 'Simpan' }).click();
    await page.waitForURL(/\/dashboard\/posts$/);

    const row = page.locator('tr', { hasText: tempTitle }).first();
    await expect(row).toBeVisible({ timeout: 10000 });

    // Clicking title navigates to read-only dashboard preview page via slug
    await row.locator('a', { hasText: tempTitle }).click();
    await page.waitForURL(/\/dashboard\/posts\/preview\?slug=[a-z0-9-]+/);
    await expect(page.getByRole('heading', { name: 'Pratinjau artikel' })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('section[aria-labelledby="preview-post-heading"] button')).toHaveCount(0);
    await page.getByRole('link', { name: 'Kembali ke artikel' }).click();
    await page.waitForURL(/\/dashboard\/posts$/);

    const refreshedRow = page.locator('tr', { hasText: tempTitle }).first();
    await expect(refreshedRow).toBeVisible({ timeout: 10000 });
    await refreshedRow.locator('button[data-post-action-trigger="true"]').click();
    await page.getByRole('menuitem', { name: 'Sunting' }).click();
    await page.waitForURL(/\/dashboard\/posts\/create\?slug=[a-z0-9-]+/);
    await expect(page.getByRole('heading', { name: 'Sunting artikel' })).toBeVisible({ timeout: 10000 });

    const deleteHeading = page.locator('aside h3', { hasText: 'Hapus artikel' });
    await expect(deleteHeading).toBeVisible();
    const deleteCard = deleteHeading.locator('..');
    await expect(deleteCard).toContainText('Menghapus artikel bersifat permanen');
    await deleteCard.getByRole('button', { name: 'Hapus artikel' }).click();

    const deleteModal = page.locator('dialog#delete-editor-post-modal[open]');
    await expect(deleteModal).toBeVisible();
    await expect(deleteModal).toContainText(tempTitle);
    await deleteModal.getByRole('button', { name: /Hapus/i }).click();
    await page.waitForURL(/\/dashboard\/posts$/);
    await expect(page.locator('tr', { hasText: tempTitle })).toHaveCount(0);
  });
});
