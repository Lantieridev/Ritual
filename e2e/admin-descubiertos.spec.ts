import { test, expect } from '@playwright/test';

test.describe('Admin Discovered Events (/admin/descubiertos)', () => {
  test('redirects unauthenticated visitors to login', async ({ page }) => {
    await page.goto('/admin/descubiertos');
    await expect(page).toHaveURL(/\/login/);
  });
});
