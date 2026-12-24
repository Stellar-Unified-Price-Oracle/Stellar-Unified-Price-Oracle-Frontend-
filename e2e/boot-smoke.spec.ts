import { test, expect, type Page } from '@playwright/test'

// ─── Boot smoke test (#1165) ──────────────────────────────────────────────────
// Runs against the production bundle served by `vite preview` (see the
// `boot-smoke` job in .github/workflows/ci.yml). Each route must render a known
// landmark and must not emit any `pageerror` or console error while booting.

const ROUTES: Array<{ path: string; landmark: (page: Page) => ReturnType<Page['locator']> }> = [
  { path: '/', landmark: (page) => page.locator('h1').first() },
  { path: '/dashboard', landmark: (page) => page.getByRole('heading', { name: 'Price Oracle Dashboard' }) },
  { path: '/prices/XLM-USD', landmark: (page) => page.locator('h1').first() },
]

for (const route of ROUTES) {
  test(`boots ${route.path} without errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console.error: ${message.text()}`)
    })

    await page.goto(route.path)
    await expect(route.landmark(page)).toBeVisible({ timeout: 15_000 })

    expect(errors, `boot errors on ${route.path}`).toEqual([])
  })
}
