import { FullConfig } from '@playwright/test';
import fs from 'fs';
import path from 'path';

async function globalSetup(_config: FullConfig) {
  console.log('🔧 Starting Playwright global setup...');

  const dirs = [
    path.resolve(process.cwd(), '../../test-results'),
    path.resolve(process.cwd(), '../../report/testing'),
  ];

  dirs.forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });

  const backendUrl = process.env.BACKEND_URL || 'http://localhost:8000';
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

  console.log(`⏳ Waiting for backend at ${backendUrl}...`);
  await waitForService(`${backendUrl}/up`, 60000);

  console.log(`⏳ Waiting for frontend at ${frontendUrl}...`);
  await waitForService(`${frontendUrl}/login`, 60000);

  console.log('✅ Global setup complete');
}

async function waitForService(url: string, timeout: number) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const response = await fetch(url, { method: 'GET' });
      if (response.ok || response.status === 204) {
        return;
      }
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Service at ${url} not ready after ${timeout}ms`);
}

export default globalSetup;
