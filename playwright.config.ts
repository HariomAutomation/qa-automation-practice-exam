import fs from 'node:fs';
import { defineConfig, devices, type Project } from '@playwright/test';

const ensureLocalNoProxy = (key: 'NO_PROXY' | 'no_proxy') => {
  const existing = (process.env[key] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const host of ['127.0.0.1', 'localhost']) {
    if (!existing.includes(host)) {
      existing.push(host);
    }
  }
  process.env[key] = existing.join(',');
};

ensureLocalNoProxy('NO_PROXY');
ensureLocalNoProxy('no_proxy');

const PORT = Number(process.env.PORT || 4185);
const BASE_URL = process.env.BASE_URL || `http://127.0.0.1:${PORT}`;
const SYSTEM_CHROME_PATH = '/usr/bin/google-chrome';

function getBrowserLaunchOptions() {
  if (!process.env.CI && process.env.PLAYWRIGHT_USE_BUNDLED !== 'true' && fs.existsSync(SYSTEM_CHROME_PATH)) {
    return { executablePath: SYSTEM_CHROME_PATH };
  }
  return {};
}

const projects: Project[] = [
  {
    name: 'ui-chromium',
    testMatch: [
      '**/beg-ui-smoke.spec.ts',
      '**/int-car-rental-ddt.spec.ts',
      '**/int-lc-workflow.spec.ts',
      '**/int-realpage-responsive.spec.ts',
      '**/adv-e2e-db-reconciliation.spec.ts'
    ],
    use: {
      ...devices['Desktop Chrome'],
      launchOptions: getBrowserLaunchOptions()
    }
  },
  {
    name: 'ui-mobile',
    testMatch: ['**/beg-ui-smoke.spec.ts', '**/int-realpage-responsive.spec.ts'],
    use: {
      ...devices['Pixel 5'],
      viewport: { width: 390, height: 844 },
      launchOptions: getBrowserLaunchOptions()
    }
  },
  {
    name: 'api',
    testMatch: ['**/beg-api-health.spec.ts', '**/int-api-contracts.spec.ts']
  },
  {
    name: 'ai-eval',
    testMatch: ['**/adv-rag-guardrails.spec.ts', '**/adv-mcp-synthetic-data.spec.ts'],
    use: {
      ...devices['Desktop Chrome'],
      launchOptions: getBrowserLaunchOptions()
    }
  }
];

if (process.env.CROSS_BROWSER === 'true') {
  projects.push(
    {
      name: 'ui-firefox',
      testMatch: ['**/beg-ui-smoke.spec.ts', '**/int-realpage-responsive.spec.ts'],
      use: {
        ...devices['Desktop Firefox']
      }
    },
    {
      name: 'ui-webkit',
      testMatch: ['**/beg-ui-smoke.spec.ts', '**/int-realpage-responsive.spec.ts'],
      use: {
        ...devices['Desktop Safari']
      }
    }
  );
}

export default defineConfig({
  testDir: './solutions/tests',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }]
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  webServer: {
    command: 'node app/server.mjs',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  },
  projects
});
