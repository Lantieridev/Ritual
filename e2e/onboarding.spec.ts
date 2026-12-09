import { expect, test } from '@playwright/test';

test.describe('First-run onboarding', () => {
  test('new signup sees signup page and onboarding API is guarded when unauthenticated', async ({
    page,
    request,
  }) => {
    const apiRes = await request.get('/api/onboarding');
    expect(apiRes.status()).toBe(401);

    await page.goto('/signup');
    await expect(page.locator('form')).toBeVisible();
    await page.screenshot({ path: 'scratchpad/onboarding/signup.png', fullPage: true });
  });
});
