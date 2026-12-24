import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);

// Runs the real app in a phone-sized browser against the real API and database.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: 2,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:8081',
    locale: 'sv-SE',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      // Creating a token also creates the signing key, which the API reads when it starts.
      command: 'dotnet user-jwts create --audience http://localhost:5080 --output token > /dev/null && dotnet run',
      cwd: '../api/src/PersonalTrainer.Api',
      url: 'http://localhost:5080/health/ready',
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
    {
      command: 'npx expo start --web --port 8081',
      url: 'http://localhost:8081',
      reuseExistingServer: !isCI,
      timeout: 120_000,
      // Only has to be set. Each test sends its own user's token instead.
      env: { BROWSER: 'none', EXPO_PUBLIC_API_URL: 'http://localhost:5080', EXPO_PUBLIC_DEV_TOKEN: 'replaced-by-tests' },
    },
  ],
});
