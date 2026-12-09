import { test, expect } from '@playwright/test';

test.describe('Admin Discovered Events (/admin/descubiertos)', () => {
  test('redirects unauthenticated visitors to login', async ({ page }) => {
    await page.goto('/admin/descubiertos');
    await expect(page).toHaveURL(/\/login/);
  });
});

// Runs against the mock-data harness: the keyboard flow needs no backend.
test.describe('Discovered events review flow', () => {
  test.use({ locale: 'es-AR' });

  const title = (page: import('@playwright/test').Page) => page.getByRole('heading', { level: 2 });

  test('J, A and R move through the queue and keep focus on the current item', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard shortcuts are a desktop flow');
    await page.goto('/dev/descubiertos');
    await expect(title(page)).toHaveText('Él mató a un policía motorizado');

    // Retried until hydration has attached the key listener.
    await expect(async () => {
      await page.keyboard.press('j');
      await expect(title(page)).toHaveText('Babasónicos', { timeout: 1000 });
    }).toPass();
    await expect(title(page)).toBeFocused();

    await page.keyboard.press('a');
    await expect(page.getByRole('status')).toHaveText('Evento aprobado y agregado al catálogo.');
    await expect(title(page)).toHaveText('Dillom');
    await expect(title(page)).toBeFocused();

    // Shortcuts are ignored while the previous decision is still being saved.
    await expect(page.getByRole('button', { name: /^Rechazar/ })).toBeEnabled();
    await page.keyboard.press('r');
    await expect(page.getByRole('status')).toHaveText('Evento rechazado.');
    await expect(title(page)).toHaveText('Conociendo Rusia');
    await expect(title(page)).toBeFocused();
  });

  test('typing in a field never triggers a shortcut', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard shortcuts are a desktop flow');
    await page.goto('/dev/descubiertos');
    const search = page.getByRole('searchbox', { name: 'Buscar' });
    await search.pressSequentially('raj');
    await expect(search).toHaveValue('raj');
    await expect(page.getByRole('status')).toBeEmpty();
  });

  test('phones get one card with large actions', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Phone layout only');
    await page.goto('/dev/descubiertos');
    await expect(page.getByText('1 de 8 · fuente-a.example')).toBeVisible();
    const approve = page.getByRole('button', { name: 'Aprobar', exact: true });
    expect((await approve.boundingBox())!.height).toBeGreaterThanOrEqual(52);
    await expect(async () => {
      await approve.click();
      await expect(title(page)).toHaveText('Babasónicos', { timeout: 1000 });
    }).toPass();
  });
});
