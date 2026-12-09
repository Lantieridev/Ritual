import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const WIDTHS = [360, 390, 412] as const;
const ZOOMS = [100, 130] as const;
const LOCALES = ['es-AR', 'en'] as const;
const SCREENSHOT_DIR = 'C:/Users/lantieri/AppData/Local/Temp/claude/s/748995327263/scratchpad/demobar';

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
          await expect(demoBar).toBeVisible();

          const metrics = await page.evaluate(() => {
            const navEl = document.querySelector('nav.fixed.bottom-0') as HTMLElement | null;
            const barEl = navEl?.querySelector('[data-demo-bar]') as HTMLElement | null;
            if (!navEl || !barEl) return null;

            const navRect = navEl.getBoundingClientRect();
            const barRect = barEl.getBoundingClientRect();

            const interactive = Array.from(barEl.querySelectorAll('a, button')) as HTMLElement[];
            const visibleInteractive = interactive.filter((el) => {
              const style = window.getComputedStyle(el);
              return style.display !== 'none' && style.visibility !== 'hidden';
            });

            const minTargetHeight = Math.min(
              ...visibleInteractive.map((el) => el.getBoundingClientRect().height)
            );
            const minFontSize = Math.min(
              ...[barEl, ...visibleInteractive].map((el) =>
                parseFloat(window.getComputedStyle(el).fontSize)
              )
            );

            const clearance = parseFloat(
              window.getComputedStyle(document.documentElement).getPropertyValue('--ritual-mobile-clearance')
            );

            // Scroll to bottom and check last heading overlap
            window.scrollTo(0, document.body.scrollHeight);
            const headings = Array.from(document.querySelectorAll('h1, h2, h3')) as HTMLElement[];
            const visibleHeadings = headings.filter((h) => {
              const r = h.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            });
            const lastHeading = visibleHeadings[visibleHeadings.length - 1];
            const lastHeadingBottom = lastHeading ? lastHeading.getBoundingClientRect().bottom : 0;

            return {
              navHeight: navRect.height,
              navTop: navRect.top,
              barHeight: barRect.height,
              minTargetHeight,
              minFontSize,
              clearance,
              lastHeadingBottom,
              docScrollWidth: document.documentElement.scrollWidth,
              docClientWidth: document.documentElement.clientWidth,
            };
          });

          expect(metrics).not.toBeNull();
          if (!metrics) return;

          // No horizontal overflow
          expect(metrics.docScrollWidth).toBeLessThanOrEqual(metrics.docClientWidth);

          // DemoBar stays on one compact row (never 3 rows)
          expect(metrics.barHeight).toBeLessThanOrEqual(zoom === 100 ? 48 : 56);

          // Fixed bottom area stays within height budget
          expect(metrics.navHeight).toBeLessThanOrEqual(zoom === 100 ? 135 : 165);

          // 24px minimum target height and 11px minimum text
          expect(metrics.minTargetHeight).toBeGreaterThanOrEqual(24);
          expect(metrics.minFontSize).toBeGreaterThanOrEqual(11);

          // CSS variable matches real height of fixed bars
          expect(Math.abs(metrics.clearance - Math.ceil(metrics.navHeight))).toBeLessThanOrEqual(2);

          // Last heading is not overlapped by the fixed bottom nav
          if (metrics.lastHeadingBottom > 0) {
            expect(metrics.lastHeadingBottom).toBeLessThanOrEqual(metrics.navTop + 1);
          }

          if ((width === 360 || width === 412) && zoom === 100) {
            fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
            const filename = `demobar-${locale}-${width}.png`;
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, filename), fullPage: false });
          }
        });
      }
    }
  }
});
