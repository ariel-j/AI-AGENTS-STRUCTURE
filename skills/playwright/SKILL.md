---
name: playwright
description: 'Playwright Test (TypeScript) implementation guide: locator priority, web-first assertions, fixtures, lightweight Page Object Model, auth via storageState, API seeding, network mocking with page.route, traces/screenshots/video, playwright.config.ts essentials, parallelism, tags, codegen/UI mode/trace viewer. Use when: "Playwright", "write E2E spec", "playwright.config", "locator", "page.route", "storageState", "trace viewer", "codegen", "Playwright fixture".'
---

# Playwright

Write fast, stable Playwright Test specs in TypeScript. Strategy: `e2e-testing`.

## Locator Priority

| Rank | Locator | Example |
|---|---|---|
| 1 | `getByRole` | `page.getByRole('button', { name: 'Save' })` |
| 2 | `getByLabel` | `page.getByLabel('Email')` |
| 3 | `getByText` | `page.getByText('Order placed')` |
| 4 | `getByTestId` | `page.getByTestId('product-item')` |
| 5 | CSS (last resort) | `page.locator('.legacy-widget')` |

- Chain/filter instead of indexes: `page.getByRole('row').filter({ hasText: 'Radar' })`.
- Never XPath or DOM paths.

## Web-First Assertions

```ts
// Bad: no auto-wait, races the UI
expect(await page.getByTestId('toast').isVisible()).toBe(true);
await page.waitForTimeout(2000);
// Good: auto-retries until timeout
await expect(page.getByTestId('toast')).toBeVisible();
await expect(page.getByRole('listitem')).toHaveCount(5);
await expect(page).toHaveURL(/\/orders\/\d+/);
```

- Never `page.waitForTimeout`; wait on state or `page.waitForResponse('**/api/orders')`.
- `expect.soft` only for independent checks in one flow.

## Fixtures

```ts
// fixtures.ts
import { test as base } from '@playwright/test';
import { ProductsPage } from './pages/products-page';

export const test = base.extend<{ productsPage: ProductsPage }>({
  productsPage: async ({ page }, use) => {
    const p = new ProductsPage(page);
    await p.goto();
    await use(p);
  },
});
export { expect } from '@playwright/test';
```

## Page Object Model (Lightweight)

- Locators + intent methods only; assertions stay in tests.

```ts
import type { Page } from '@playwright/test';
export class ProductsPage {
  constructor(private page: Page) {}
  items = () => this.page.getByTestId('product-item');
  goto = () => this.page.goto('/products');
  filter = (c: string) => this.page.getByLabel('Category').selectOption(c);
}
```

## Auth via storageState

```ts
// auth.setup.ts
import { test as setup, expect } from '@playwright/test';
setup('authenticate', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(process.env.E2E_USER!);
  await page.getByLabel('Password').fill(process.env.E2E_PASS!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
  await page.context().storageState({ path: 'playwright/.auth/user.json' });
});
```

- Add `playwright/.auth` to `.gitignore`.

## API Seeding and Network Mocking

```ts
test('shows new order', async ({ page, request }) => {
  const res = await request.post('/api/test/orders', { data: { sku: 'R-1' } });
  expect(res.ok()).toBeTruthy();
  const { id } = await res.json();
  await page.goto(`/orders/${id}`);
  await expect(page.getByRole('heading', { name: /R-1/ })).toBeVisible();
});

test('shows error on 500', async ({ page }) => {
  await page.route('**/api/products', route => route.fulfill({ status: 500 }));
  await page.goto('/products');
  await expect(page.getByRole('alert')).toBeVisible();
});
```

- Mock third-party/unstable boundaries; keep own backend real for journey tests.

## playwright.config.ts Essentials

```ts
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['junit', { outputFile: 'results.xml' }]] : 'list',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
  ],
});
```

- Team file convention `*.e2e.spec.ts`: set `testMatch: /.*\.e2e\.spec\.ts/` if specs live next to components.

## Parallelism and Tags

- `fullyParallel: true`; tests must not share data (`e2e-testing`).
- `test.describe.configure({ mode: 'serial' })` only when unavoidable.
- Shard in CI: `npx playwright test --shard=1/4`.
- Tags: `test('checkout', { tag: '@smoke' }, async ({ page }) => {...})`, run with `--grep @smoke`.

## Commands

| Task | Command |
|---|---|
| Run all | `npx playwright test` |
| Run tag | `npx playwright test --grep @smoke` |
| UI mode | `npx playwright test --ui` |
| Debug | `npx playwright test --debug` |
| Codegen | `npx playwright codegen http://localhost:4200` |
| Trace viewer | `npx playwright show-trace trace.zip` |
| Report | `npx playwright show-report` |
| Install browsers (CI) | `npx playwright install --with-deps` |

## Accessibility

- `@axe-core/playwright`: `await new AxeBuilder({ page }).analyze()`, assert `violations` empty. Details: `accessibility`.

## Checklist

- [ ] Locators follow priority; no CSS/XPath unless justified
- [ ] Only web-first assertions; zero `waitForTimeout`
- [ ] Setup via fixtures/API, not UI clicks
- [ ] Auth reused via `storageState`, auth files gitignored
- [ ] External/unstable calls mocked with `page.route`
- [ ] Retries CI-only, `forbidOnly` in CI
- [ ] Trace/screenshot/video retained on failure
- [ ] Critical journeys tagged `@smoke`
- [ ] Spec passes with `--repeat-each=5` locally
