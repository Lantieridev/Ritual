import { test, expect } from '@playwright/test';

const WIDTHS = [360, 390, 412] as const;
const ZOOMS = [100, 130] as const;
const LOCALES = ['es-AR', 'en'] as const;

test.describe('DemoBar Mobile Layout & Visual Budget', () => {
  for (const locale of LOCALES) {
    for (const width of WIDTHS) {
      for (const zoom of ZOOMS) {
        test(`${locale} @ ${width}px (zoom ${zoom}%)`, async ({ page, context }) => {
          await context.addCookies([
            {
              name: 'ritual-locale',
              value: locale,
              domain: 'localhost',
              path: '/',
            },
          ]);

          await page.setViewportSize({ width, height: 844 });
          const response = await page.goto('/');
          expect(response?.status()).toBe(200);
          await page.waitForLoadState('load');

          if (zoom !== 100) {
            await page.evaluate((z) => {
              document.documentElement.style.fontSize = `${z}%`;
            }, zoom);
            await page.waitForTimeout(150);
          }

          const nav = page.locator('nav.fixed.bottom-0').first();
          await expect(nav).toBeVisible();

          const demoBar = nav.locator('[data-demo-bar]');
          await expect(demoBar).toHaveCount(0);
        });
      }
    }
  }
});
