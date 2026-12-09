import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR =
  'C:/Users/lantieri/AppData/Local/Temp/claude/s/748995327263/scratchpad/onboarding';

test.describe('First-run onboarding', () => {
  test('new signup sees signup page and onboarding API is guarded when unauthenticated', async ({
    page,
    request,
  }) => {
    const apiRes = await request.get('/api/onboarding');
    expect(apiRes.status()).toBe(401);

    await page.goto('/signup');
    await expect(page.locator('form')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/signup.png`, fullPage: true });

    await page.goto('/');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/home.png`, fullPage: true });
  });
});
