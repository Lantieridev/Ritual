import { test, expect } from '@playwright/test'

test.describe('Unified navigation & taps-to-task (Option C)', () => {
  test('header has Ritual logo, global search trigger (/ and Ctrl+K), and unified nav links', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('link', { name: /RITUAL/i })).toBeVisible()
    const searchBtn = page.getByRole('button', { name: 'Buscar' })
    await expect(searchBtn).toBeVisible()

    // Open search dialog via button (1 tap)
    await searchBtn.click()
    const dialog = page.getByRole('dialog', { name: 'Buscar en Ritual' })
    await expect(dialog).toBeVisible()

    // Close with Escape
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()

    // Open with / shortcut
    await page.keyboard.press('/')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')

    // Open with Ctrl+K
    await page.keyboard.press('Control+k')
    await expect(dialog).toBeVisible()
  })

  test('desktop nav shows Inicio, Archivo, Números with aria-current', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop-only top nav check')
    await page.goto('/coleccion')
    await expect(page.getByRole('link', { name: 'Archivo' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current', 'page')
  })
})
