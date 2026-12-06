import { test, expect, type Page } from '@playwright/test';
import zlib from 'node:zlib';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

function createTestPngBuffer(width = 8, height = 8): Buffer {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rawRows: Buffer[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(1 + width * 3);
    row[0] = 0;
    for (let x = 0; x < width; x += 1) {
      row[1 + x * 3] = 217;
      row[2 + x * 3] = 107;
      row[3 + x * 3] = 39;
    }
    rawRows.push(row);
  }
  const idat = zlib.deflateSync(Buffer.concat(rawRows));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function loginAs(page: Page, email: string, password: string) {
  await page.goto(`${FRONTEND_URL}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/);
}

test.describe('Dashboard Overview, Global Search, About & Profile', () => {
  test('dashboard overview renders KPI cards, charts, global search modal, sidebar toggle, and about/404 routes', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'suryaman@hsrtech.id', 'Pekanbaru@123');

    // Overview KPI cards & chart sections
    await expect(page.getByRole('region', { name: 'Ringkasan statistik redaksi' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Arsip saya' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Distribusi Status Artikel' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Artikel Terpopuler' })).toBeVisible();

    // Global Search modal opens, searches Laravel API, and closes via backdrop without <form method="dialog">
    await page.getByRole('button', { name: 'Buka pencarian global' }).first().click();
    const searchInput = page.locator('#global-search-modal-input');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('Sanctum');
    await expect(page.locator('#global-search-modal button:has-text("Baca")').first()).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await expect(searchInput).not.toBeVisible();

    // Sidebar collapse & expand toggle
    await page.getByRole('button', { name: 'Perkecil sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Perluas sidebar' })).toBeVisible();
    await page.getByRole('button', { name: 'Perluas sidebar' }).click();

    // About page accessible & removed /dashboard/settings returns 404
    await page.goto(`${FRONTEND_URL}/dashboard/about`);
    await expect(page.getByRole('heading', { name: 'Tentang Aplikasi HSR Blog' })).toBeVisible();

    const settingsResp = await page.goto(`${FRONTEND_URL}/dashboard/settings`);
    expect(settingsResp?.status()).toBe(404);

    expect(pageErrors).toHaveLength(0);
  });

  test('/dashboard/profile supports bio update/restore, tab switching, password validation, and login history', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'bagas@hsrtech.id', 'Pekanbaru@123');
    await page.goto(`${FRONTEND_URL}/dashboard/profile`);
    await expect(page.getByRole('heading', { name: 'Profil', exact: true })).toBeVisible({ timeout: 10000 });

    // Edit bio & persist cleanly across reload, then restore original value
    const bioTextarea = page.locator('#profile-bio-textarea');
    await expect(bioTextarea).toBeVisible();
    const originalBio = await bioTextarea.inputValue();
    const updatedBio = `${originalBio} [E2E verified]`.trim();

    await bioTextarea.fill(updatedBio);
    const savePromise = page.waitForResponse(
      (res) => res.url().includes('/api/profile') && res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Simpan perubahan profil' }).click();
    expect((await savePromise).status()).toBe(200);

    await page.reload();
    await expect(page.locator('#profile-bio-textarea')).toHaveValue(updatedBio, { timeout: 10000 });

    // Restore original bio
    await page.locator('#profile-bio-textarea').fill(originalBio);
    const restorePromise = page.waitForResponse(
      (res) => res.url().includes('/api/profile') && res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Simpan perubahan profil' }).click();
    expect((await restorePromise).status()).toBe(200);

    // Switch to Keamanan tab -> wrong current password returns 422 cleanly, login history renders
    await page.locator('#tab-security').click();
    await expect(page.getByRole('heading', { name: 'Ganti Kata Sandi' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '5 Login Terakhir' })).toBeVisible();

    const secPanel = page.locator('#panel-security');
    await secPanel.locator('input[placeholder="Masukkan kata sandi saat ini"]').fill('WrongPass#999');
    await secPanel.locator('input[placeholder="Minimal 12 karakter kompleks"]').fill('NewSecure#2026');
    await secPanel.locator('input[placeholder="Ulangi kata sandi baru"]').fill('NewSecure#2026');

    const pwRespPromise = page.waitForResponse(
      (res) => res.url().includes('/api/profile/password') && res.request().method() === 'PUT',
    );
    await secPanel.getByRole('button', { name: 'Perbarui kata sandi' }).click();
    expect((await pwRespPromise).status()).toBe(422);

    expect(pageErrors).toHaveLength(0);
  });

  test('/dashboard/profile can upload, crop 1:1, save, and reset avatar image without CSP errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const cspErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().includes('Content Security Policy')) {
        cspErrors.push(msg.text());
      }
    });

    await loginAs(page, 'bagas@hsrtech.id', 'Pekanbaru@123');
    await page.goto(`${FRONTEND_URL}/dashboard/profile`);
    await expect(page.getByRole('heading', { name: 'Avatar & Identitas Visual' })).toBeVisible({ timeout: 10000 });

    const fileInput = page.locator('input[type="file"][aria-label="Unggah berkas foto avatar"]');
    await fileInput.setInputFiles({
      name: 'avatar-test.png',
      mimeType: 'image/png',
      buffer: createTestPngBuffer(16, 16),
    });

    const cropDialog = page.getByRole('dialog', { name: 'Sesuaikan Foto Avatar' });
    await expect(cropDialog).toBeVisible({ timeout: 10000 });

    const applyButton = cropDialog.getByRole('button', { name: 'Terapkan foto 1:1' });
    await expect(applyButton).toBeEnabled({ timeout: 10000 });

    const uploadPromise = page.waitForResponse(
      (res) => res.url().includes('/api/uploads') && res.request().method() === 'POST',
    );
    const avatarUpdatePromise = page.waitForResponse(
      (res) => res.url().includes('/api/profile/avatar') && res.request().method() === 'PUT',
    );
    await applyButton.click();

    const uploadResponse = await uploadPromise;
    expect(uploadResponse.status()).toBe(201);
    const uploadJson = (await uploadResponse.json()) as { url?: string };
    expect(uploadJson.url).toMatch(/\/storage\/uploads\/avatar\/avatar-\d+-[a-f0-9]{12}\.(webp|png|jpg)$/);
    expect((await avatarUpdatePromise).status()).toBe(200);
    await expect(cropDialog).not.toBeVisible({ timeout: 10000 });

    // Uploaded avatar renders and Delete button appears
    await expect(page.getByRole('button', { name: 'Hapus avatar' })).toBeVisible();
    await expect(page.locator('#panel-profile img[alt^="Avatar "]')).toBeVisible();

    // Reset avatar cleanly
    const resetPromise = page.waitForResponse(
      (res) => res.url().includes('/api/profile/avatar') && res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Hapus avatar' }).click();
    expect((await resetPromise).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Hapus avatar' })).not.toBeVisible();

    expect(cspErrors).toHaveLength(0);
    expect(pageErrors).toHaveLength(0);
  });
});
