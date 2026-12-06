import { FullConfig } from '@playwright/test';
import fs from 'fs';
import path from 'path';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Starting Playwright global teardown...');

  // Cleanup test data if needed
  // Could call API to delete test users, etc.

  // Generate summary report
  const resultsDir = path.resolve(process.cwd(), 'test-results');
  const reportDir = path.resolve(process.cwd(), '../../report/testing');

  if (fs.existsSync(resultsDir)) {
    const files = fs.readdirSync(resultsDir);
    console.log(`📊 Test artifacts in ${resultsDir}:`, files);
  }

  console.log('✅ Global teardown complete');
}

export default globalTeardown;