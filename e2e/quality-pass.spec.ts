import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const ROUTES = ['/', '/coleccion', '/buscar', '/logros']
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

for (const viewport of [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 375, height: 812 },
]) {
  test.describe(`quality pass (${viewport.name})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const route of ROUTES) {
      test(`${route} passes WCAG 2.2 AA axe checks without console errors or overflow`, async ({
        page,
      }) => {
        const errors: string[] = []
        page.on('pageerror', (err) => errors.push(err.message))

        await page.goto(route, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('main, [role="main"]').first()).toBeVisible()

        const hasHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1
        )
        expect(hasHorizontalOverflow).toBe(false)

        const axeResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
        expect(axeResults.violations).toEqual([])

        expect(errors).toEqual([])
      })
    }

    test('/admin redirects unauthenticated users to /login', async ({ page }) => {
      await page.goto('/admin', { waitUntil: 'domcontentloaded' })
      await expect(page).toHaveURL(/\/login/)
    })
  })
}
