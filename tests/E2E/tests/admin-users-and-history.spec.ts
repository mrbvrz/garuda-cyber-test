import { test, expect, type Page } from '@playwright/test';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto(`${FRONTEND_URL}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/);
}

test.describe('Admin User Management, History Logs & RBAC', () => {
  test('admin can view, search, filter, invite, and delete disposable user on /dashboard/users, and view /dashboard/history', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'suryaman@hsrtech.id', 'Pekanbaru@123');

    // 1. /dashboard/users (sortable headers + 2-line date/time + colored Penulis badge)
    await page.goto(`${FRONTEND_URL}/dashboard/users`);
    await expect(page.getByRole('heading', { name: 'Pengguna' })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Total pengguna')).toBeVisible();
    for (const col of ['Pengguna', 'Peran', 'Status Akun', 'Terdaftar', 'Terakhir Login']) {
      await expect(page.locator('thead th button', { hasText: col })).toBeVisible();
    }
    await expect(page.locator('tbody tr').first()).toContainText(/\d{2}:\d{2}:\d{2}/);

    // Search for seeded user Bagas
    const userSearch = page.locator('input[placeholder="Cari nama atau email pengguna..."]');
    await userSearch.fill('bagas@hsrtech.id');
    await expect(page.locator('tbody tr', { hasText: 'Bagas Pratama' }).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Hapus kata kunci pencarian' }).click();

    // Open Filter menu
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(page.locator('[aria-label="Menu filter pengguna"]')).toBeVisible();
    await page.getByRole('button', { name: 'Filter' }).click();

    // Invite disposable user via modal -> verify row appears -> delete it cleanly
    const inviteEmail = `e2e.invite.${Date.now()}@hsrtech.id`;
    await page.getByRole('button', { name: 'Tambah pengguna' }).first().click();
    await expect(page.locator('#invite-user-name')).toBeVisible();
    await page.fill('#invite-user-name', 'E2E Invited Author');
    await page.fill('#invite-user-email', inviteEmail);

    const inviteRespPromise = page.waitForResponse(
      (res) => res.url().includes('/api/users') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Kirim undangan' }).click();
    expect((await inviteRespPromise).status()).toBe(201);

    // Search & delete disposable invited user
    await userSearch.fill(inviteEmail);
    const invitedRow = page.locator('tbody tr', { hasText: inviteEmail }).first();
    await expect(invitedRow).toBeVisible({ timeout: 10000 });
    await invitedRow.locator('button[data-row-menu-trigger="true"]').click();
    await page.getByRole('menuitem', { name: /Hapus/i }).click();

    const deleteModal = page.locator('dialog#delete-user-modal[open]');
    await expect(deleteModal).toBeVisible();
    await deleteModal.getByRole('button', { name: 'Ya, hapus pengguna' }).click();
    await expect(page.locator('tbody tr', { hasText: inviteEmail })).toHaveCount(0, { timeout: 10000 });

    // 2. /dashboard/history (sortable headers, no summary count, 2-line date/time)
    await page.goto(`${FRONTEND_URL}/dashboard/history`);
    await expect(page.getByRole('heading', { name: 'Riwayat' })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input[placeholder="Cari pengguna, berita, atau detail..."]')).toBeVisible();
    for (const col of ['Pengguna', 'Aktivitas', 'Keterangan', 'Waktu & IP']) {
      await expect(page.locator('thead th button', { hasText: col })).toBeVisible();
    }
    await expect(page.locator('text=/Menampilkan .* aktivitas/')).toHaveCount(0);
    await expect(page.locator('tbody tr').first()).toContainText(/\d{2}:\d{2}:\d{2}/);

    expect(pageErrors).toHaveLength(0);
  });

  test('non-admin author cannot access /dashboard/users or /dashboard/history and sidebar hides admin links', async ({ page }) => {
    await loginAs(page, 'bagas@hsrtech.id', 'Pekanbaru@123');

    const nav = page.locator('nav[aria-label="Menu dashboard"]');
    await expect(nav.getByRole('link', { name: 'Dasbor' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Artikel' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Tentang' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Pengguna' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Riwayat' })).toHaveCount(0);

    await page.goto(`${FRONTEND_URL}/dashboard/users`);
    await expect(page.getByRole('heading', { name: 'Halaman Khusus Administrator' })).toBeVisible({ timeout: 10000 });

    await page.goto(`${FRONTEND_URL}/dashboard/history`);
    await expect(page.getByRole('heading', { name: 'Halaman Khusus Administrator' })).toBeVisible({ timeout: 10000 });
  });
});
