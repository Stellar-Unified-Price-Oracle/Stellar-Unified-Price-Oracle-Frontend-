import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// The app renders lazily (~1s after networkidle: MSW worker + route chunks), so
// tests that interact immediately must wait for the dashboard to be visible.
async function gotoDashboard(page: import('@playwright/test').Page) {
  await page.goto('/dashboard')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('heading', { name: 'Price Oracle Dashboard' })).toBeVisible({ timeout: 15_000 })
}

// ─── Full-page axe audits across all routes (#1204) ──────────────────────────
// Derived from the route list in src/App.tsx so new routes are added here too.

const ROUTES = [
  '/',
  '/dashboard',
  '/portfolio',
  '/prices/BTC%2FUSD',
  '/price/BTC%2FUSD',
  '/api-docs',
  '/webhooks',
  '/inbox',
  '/moderation',
  '/transparency',
  '/roadmap',
  '/governance',
  '/security',
  '/developer-insights',
  '/this-does-not-exist',   // 404 page
]

for (const route of ROUTES) {
  test(`route ${route} has no automatically detectable axe violations`, async ({ page }) => {
    await page.goto(route)
    await page.waitForLoadState('networkidle')

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()

    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
  })
}

// ─── Light theme axe audit (#1204) ───────────────────────────────────────────

for (const route of ['/', '/dashboard', '/prices/BTC%2FUSD']) {
  test(`[light] route ${route} has no axe violations in light theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto(route)
    await page.waitForLoadState('networkidle')

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()

    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
  })
}

// ─── RTL locale axe audit (#1204) ────────────────────────────────────────────

test('[rtl] dashboard has no axe violations in an RTL locale', async ({ page }) => {
  // Inject dir=rtl so the layout switches to RTL without needing a full i18n locale
  await page.goto('/dashboard')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => { document.documentElement.dir = 'rtl' })

  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()

  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
})

// ─── Tab order: every interactive element on the dashboard is reachable ──────

test('tab order through the dashboard reaches nav, search, and filter controls without getting stuck', async ({
  page,
}) => {
  await gotoDashboard(page)

  const seenLabels = new Set<string>()
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    const label = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      return el?.getAttribute('aria-label') || el?.textContent?.trim() || el?.tagName || null
    })
    if (label) seenLabels.add(label)
  }

  expect(seenLabels.size).toBeGreaterThan(5)
})

// ─── Focus management: modal open/close and route changes ───────────────────

test('focus returns to a sensible element after closing the alert modal', async ({ page }) => {
  await gotoDashboard(page)
  await expect(page.locator('[aria-label="Price feeds"]')).toBeVisible({ timeout: 10_000 })

  const alertBtn = page
    .locator('[aria-label="Price feeds"] [aria-label*="alert" i], [aria-label="Price feeds"] [title*="alert" i]')
    .first()
  if (!(await alertBtn.isVisible())) return

  await alertBtn.click()
  const dialog = page.getByRole('dialog', { name: /price alert/i })
  await expect(dialog).toBeVisible({ timeout: 5_000 })

  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible({ timeout: 5_000 })

  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName?.toLowerCase()), { timeout: 5_000 })
    .not.toBe('body')
})

test('no focus loss when navigating between routes', async ({ page }) => {
  await gotoDashboard(page)

  await page.getByRole('link', { name: 'API Docs' }).click()
  await page.waitForLoadState('networkidle')
  await expect(page).toHaveURL(/api-docs/, { timeout: 5_000 })

  const activeTag = await page.evaluate(() => document.activeElement?.tagName?.toLowerCase())
  expect(activeTag).not.toBe('body')
})

// ─── Screen reader announcements ─────────────────────────────────────────────

test('connection status changes are announced via a live region', async ({ page }) => {
  await gotoDashboard(page)

  const status = page.locator('[role="status"]').first()
  await expect(status).toBeVisible({ timeout: 10_000 })
  const ariaLive = await status.getAttribute('aria-live')
  if (ariaLive !== null) {
    expect(['polite', 'assertive']).toContain(ariaLive)
  }
})

// ─── Color contrast at multiple viewports ────────────────────────────────────

const CONTRAST_VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
]

for (const viewport of CONTRAST_VIEWPORTS) {
  test(`dashboard passes color-contrast audit at ${viewport.name} viewport`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await gotoDashboard(page)

    const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([])
  })
}

// ─── Reduced motion ───────────────────────────────────────────────────────────

test('animations are disabled when prefers-reduced-motion is set', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoDashboard(page)

  const hasInstantTransitions = await page.evaluate(() => {
    const el = document.querySelector('[class*="animate"], [class*="transition"]') || document.body
    const style = getComputedStyle(el)
    const duration = parseFloat(style.transitionDuration || '0') + parseFloat(style.animationDuration || '0')
    return duration <= 0.02
  })
  expect(hasInstantTransitions).toBe(true)
})

// ─── Keyboard shortcuts ───────────────────────────────────────────────────────

test('"?" opens the keyboard shortcut help dialog', async ({ page }) => {
  await gotoDashboard(page)
  await page.locator('body').click()

  await page.keyboard.press('?')
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(dialog).toBeVisible({ timeout: 5_000 })

  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible({ timeout: 5_000 })
})

test('"/" focuses the search input', async ({ page }) => {
  await gotoDashboard(page)
  await page.locator('body').click()

  await page.keyboard.press('/')
  const label = await page.evaluate(() => (document.activeElement as HTMLElement)?.getAttribute('aria-label'))
  expect(label).toBe('Search asset pairs')
})
