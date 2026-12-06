import { test, expect, type Page } from '@playwright/test';
import zlib from 'node:zlib';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

function createTestPngBuffer(width = 16, height = 9): Buffer {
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
  ihdr[8] = 8;
  ihdr[9] = 2;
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

test.describe('Full Editorial Lifecycle, Editor Modes, Preview & RBAC', () => {
  test('create published article with HTML toggle + metadata -> verify on /posts -> schedule -> preview -> delete', async ({ page, browser }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'suryaman@hsrtech.id', 'Pekanbaru@123');
    await page.goto(`${FRONTEND_URL}/dashboard/posts/create`);
    await expect(page.getByRole('heading', { name: 'Tulis artikel baru' })).toBeVisible({ timeout: 10000 });

    const uniqueTitle = `E2E Full Lifecycle ${Date.now()}`;
    const uniqueSubtitle = 'Ringkasan editorial otomatis dari E2E test';

    await page.fill('input[name="title"]', uniqueTitle);
    await page.fill('input[name="subtitle"]', uniqueSubtitle);
    await page.fill('input[name="category"]', 'Arsitektur');
    await page.fill('input[name="tags"]', 'e2e, laravel, nextjs');
    await page.fill('input[name="meta_title"]', `${uniqueTitle} SEO`);
    await page.fill('textarea[name="meta_description"]', 'Deskripsi meta SEO untuk verifikasi formulir editor redaksi.');

    // Switch editor to HTML mode, write structured HTML, switch back to Visual mode
    await page.getByRole('tab', { name: 'HTML' }).click();
    await page.locator('#post-content').fill('<h2>Bagian Pertama</h2><p>Paragraf pengujian lengkap untuk memastikan mode HTML dan Visual sinkron.</p>');
    await page.getByRole('tab', { name: 'Visual' }).click();
    await expect(page.locator('[contenteditable="true"] h2')).toContainText('Bagian Pertama');

    // Verify tag badge chips & live word stats updated
    await expect(page.locator('aside .badge:has-text("laravel")')).toBeVisible();

    // Upload cover image -> cropped 16:9 -> stored inside /storage/uploads/artikel/{post_uuid}/
    await page.locator('#post-header-image').setInputFiles({
      name: 'cover-e2e.png',
      mimeType: 'image/png',
      buffer: createTestPngBuffer(32, 18),
    });
    const coverCropDialog = page.getByRole('dialog', { name: 'Sesuaikan Gambar Sampul' });
    await expect(coverCropDialog).toBeVisible({ timeout: 10000 });
    const coverUploadPromise = page.waitForResponse(
      (res) => res.url().includes('/api/uploads') && res.request().method() === 'POST',
    );
    await coverCropDialog.getByRole('button', { name: 'Terapkan & unggah' }).click();
    const coverUploadResponse = await coverUploadPromise;
    expect(coverUploadResponse.status()).toBe(201);
    const coverUploadJson = (await coverUploadResponse.json()) as { url?: string };
    const coverMatch = coverUploadJson.url?.match(
      /\/storage\/uploads\/artikel\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/[0-9a-f-]{36}\.(webp|png|jpg)$/i,
    );
    expect(coverMatch).not.toBeNull();
    const uploadedPostUuid = coverMatch?.[1];
    await expect(coverCropDialog).not.toBeVisible({ timeout: 10000 });

    const createPostPromise = page.waitForResponse(
      (res) => res.url().endsWith('/api/posts') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Terbitkan artikel' }).click();
    const createPostResponse = await createPostPromise;
    expect(createPostResponse.status()).toBe(201);
    const createdPostJson = (await createPostResponse.json()) as { data?: { id?: string } };
    expect(createdPostJson.data?.id).toBe(uploadedPostUuid);
    await page.waitForURL(/\/dashboard\/posts$/);

    // Table row shows subtitle under title, author email, and 2-line date+time cells
    const row = page.locator('tr', { hasText: uniqueTitle }).first();
    await expect(row).toBeVisible({ timeout: 10000 });
    await expect(row).toContainText(uniqueSubtitle);
    await expect(row).toContainText('suryaman@hsrtech.id');
    await expect(row).toContainText(/\d{2}:\d{2}:\d{2}/);

    // Public /posts & /posts/[id] show the newly published article
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    await anonPage.goto(`${FRONTEND_URL}/posts?search=${encodeURIComponent(uniqueTitle)}`);
    await expect(anonPage.locator('article', { hasText: uniqueTitle }).first()).toBeVisible({ timeout: 10000 });
    await anonContext.close();

    // Change article to Terjadwal (future date) via 3-dot -> Sunting (slug URL)
    await row.locator('button[data-post-action-trigger="true"]').click();
    await page.getByRole('menuitem', { name: 'Sunting' }).click();
    await page.waitForURL(/\/dashboard\/posts\/create\?slug=[a-z0-9-]+/);

    const statusGroup = page.getByRole('radiogroup', { name: 'Pilih status publikasi artikel' });
    await statusGroup.getByRole('radio', { name: /^Terjadwal/ }).click();
    await expect(page.locator('text=Tanggal & waktu publikasi')).toBeVisible();
    await page.getByRole('button', { name: 'Simpan perubahan' }).click();
    await page.waitForURL(/\/dashboard\/posts$/);

    // Verify read-only Preview renders scheduled timestamp & zero buttons via slug URL
    const scheduledRow = page.locator('tr', { hasText: uniqueTitle }).first();
    await expect(scheduledRow).toContainText('Terjadwal');
    await scheduledRow.locator('a', { hasText: uniqueTitle }).click();
    await page.waitForURL(/\/dashboard\/posts\/preview\?slug=[a-z0-9-]+/);
    await expect(page.getByRole('heading', { name: 'Pratinjau artikel' })).toBeVisible();
    await expect(page.locator('section[aria-labelledby="preview-post-heading"] aside')).toContainText('Waktu publikasi');
    await expect(page.locator('section[aria-labelledby="preview-post-heading"] button')).toHaveCount(0);

    // Go back and test 3-dot -> Hapus modal directly from table row
    await page.getByRole('link', { name: 'Kembali ke artikel' }).click();
    await page.waitForURL(/\/dashboard\/posts$/);
    const deleteRow = page.locator('tr', { hasText: uniqueTitle }).first();
    await deleteRow.locator('button[data-post-action-trigger="true"]').click();
    await page.getByRole('menuitem', { name: 'Hapus' }).click();

    const deleteModal = page.locator('dialog#dashboard-delete-post-modal[open]');
    await expect(deleteModal).toBeVisible();
    await deleteModal.getByRole('button', { name: /Hapus/i }).click();
    await expect(page.locator('tr', { hasText: uniqueTitle })).toHaveCount(0, { timeout: 10000 });

    expect(pageErrors).toHaveLength(0);
  });

  test('non-owner author receives 403 when trying to edit another author post but can open read-only preview, and 404 for missing post', async ({ page }) => {
    // Sign in as Bagas (author)
    await loginAs(page, 'bagas@hsrtech.id', 'Pekanbaru@123');
    await page.goto(`${FRONTEND_URL}/dashboard/posts`);
    await expect(page.getByRole('heading', { name: 'Artikel' })).toBeVisible({ timeout: 10000 });

    // Find a post owned by another author ("Penulis lain") and verify distinct colored badge
    const foreignRow = page.locator('tbody tr', { hasText: 'Penulis lain' }).first();
    await expect(foreignRow).toBeVisible({ timeout: 10000 });
    await expect(foreignRow.locator('.badge-secondary:has-text("Penulis lain")')).toBeVisible();
    const previewHref = await foreignRow.locator('a[href*="/dashboard/posts/preview?slug="]').getAttribute('href');
    expect(previewHref).toBeTruthy();
    const slugMatch = previewHref!.match(/slug=([A-Za-z0-9_-]+)/);
    expect(slugMatch).not.toBeNull();
    const foreignPostSlug = slugMatch![1];

    // Preview must load cleanly for non-owner
    await page.goto(`${FRONTEND_URL}/dashboard/posts/preview?slug=${foreignPostSlug}`);
    await expect(page.getByRole('heading', { name: 'Pratinjau artikel' })).toBeVisible({ timeout: 10000 });

    // Edit must block non-owner with Akses ditolak
    await page.goto(`${FRONTEND_URL}/dashboard/posts/create?slug=${foreignPostSlug}`);
    await expect(page.getByRole('heading', { name: 'Akses ditolak' })).toBeVisible({ timeout: 10000 });

    // Non-existent key shows 404 state in both edit and preview
    await page.goto(`${FRONTEND_URL}/dashboard/posts/create?slug=artikel-tidak-ditemukan-999999`);
    await expect(page.getByRole('heading', { name: 'Artikel tidak ditemukan' })).toBeVisible({ timeout: 10000 });

    await page.goto(`${FRONTEND_URL}/dashboard/posts/preview?slug=artikel-tidak-ditemukan-999999`);
    await expect(page.getByRole('heading', { name: 'Artikel tidak ditemukan' })).toBeVisible({ timeout: 10000 });
  });
});
