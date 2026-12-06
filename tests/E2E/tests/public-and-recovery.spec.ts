import { test, expect } from '@playwright/test';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

test.describe('Public Journal & Recovery Pages', () => {
  test('root / renders 1-page full-screen home without footer or blog list, and /posts serves published archive', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${FRONTEND_URL}/`);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'HSRTECH' }).first()).toBeVisible({ timeout: 10000 });
    const homeHeading = page.getByRole('heading', { level: 1 });
    await expect(homeHeading).toBeVisible({ timeout: 10000 });
    await expect(homeHeading).toContainText('Halo.');
    await expect(homeHeading).toContainText('HSRTECH.');
    await expect(page.locator('footer')).toHaveCount(0);
    await expect(page.locator('article')).toHaveCount(0);
    await expect(page.locator('.dashboard-inset-panel')).toHaveCount(0);
    await expect(page.locator('.dashboard-header-wash')).toHaveCount(1);

    // Navigate from single-page Beranda CTA to /posts blog list
    await page.getByRole('link', { name: 'Jelajahi Artikel' }).click();
    await page.waitForURL(/\/posts$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Daftar Artikel Terbit' })).toBeVisible({ timeout: 10000 });

    // Theme toggle cycles cleanly between Cukup Kopi & Cukup Terang (matching dashboard)
    const themeToggle = page.locator('button[data-theme-mode]').first();
    await expect(themeToggle).toBeVisible();
    await themeToggle.click();
    if ((await page.locator('html').getAttribute('data-theme')) !== 'cukup-kopi') {
      await themeToggle.click();
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'cukup-kopi');
    await themeToggle.click();
    if ((await page.locator('html').getAttribute('data-theme')) !== 'cukup-terang') {
      await themeToggle.click();
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'cukup-terang');

    // Search published articles
    const searchInput = page.locator('input[placeholder*="Cari judul atau topik"]').first();
    await searchInput.fill('Sanctum');
    await page.locator('button[aria-label="Cari artikel"]').click();
    await expect(page.locator('article').first()).toBeVisible({ timeout: 10000 });

    // Clear button (x) clears search cleanly
    await page.locator('button[aria-label="Hapus kata kunci pencarian"]').click();
    await expect(searchInput).toHaveValue('');

    // Open first published article detail (uses slug URL, not bare numeric ID)
    const firstArticleLink = page.locator('article a[href^="/posts/"]').first();
    await expect(firstArticleLink).toBeVisible({ timeout: 10000 });
    await firstArticleLink.click();
    await page.waitForURL(/\/posts\/[a-z0-9-]+$/);
    await expect(page.getByRole('link', { name: 'Kembali' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    expect(pageErrors).toHaveLength(0);
  });

  test('/posts/999999 displays 404 article not found state cleanly', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/posts/999999`);
    await expect(page.getByRole('heading', { name: 'Artikel tidak ditemukan' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: 'Kembali ke daftar artikel' })).toBeVisible();
  });

  test('/forget-password handles validation and shows confirmation state on valid email', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${FRONTEND_URL}/forget-password`);
    await expect(page.locator('input[name="email"]')).toBeVisible();

    // Empty submit triggers client validation without navigation crash
    await page.click('button[type="submit"]');
    await expect(page.locator('[role="alert"], .text-error').first()).toBeVisible({ timeout: 5000 });

    // Valid email triggers API reset email request
    const resPromise = page.waitForResponse(
      (res) => res.url().includes('/api/forgot-password') && res.request().method() === 'POST',
    );
    await page.fill('input[name="email"]', 'suryaman@hsrtech.id');
    await page.click('button[type="submit"]');
    const res = await resPromise;
    expect([200, 429]).toContain(res.status());

    if (res.status() === 200) {
      await expect(page.getByRole('heading', { name: 'Tautan Pemulihan Terkirim' })).toBeVisible({ timeout: 10000 });
      await expect(page.locator('text=suryaman@hsrtech.id')).toBeVisible();
    }

    expect(pageErrors).toHaveLength(0);
  });

  test('/reset-password and /activate-account handle missing or invalid tokens gracefully', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/reset-password`);
    await expect(page.getByRole('heading', { name: 'Tautan Pemulihan Tidak Lengkap' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: 'Ajukan reset kata sandi baru' })).toBeVisible();

    await page.goto(`${FRONTEND_URL}/activate-account`);
    await expect(page.getByRole('heading', { name: 'Undangan Tidak Valid' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('link', { name: 'Ke halaman masuk' })).toBeVisible();
  });
});
