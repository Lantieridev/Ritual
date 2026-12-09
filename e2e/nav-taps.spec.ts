import { test, expect } from '@playwright/test'

test.describe('Unified navigation & taps-to-task', () => {
  test('header carries the logo and search; "Cargar show" is not in the header', async ({ page }) => {
    await page.goto('/')
    const header = page.locator('header')
    await expect(header.getByRole('link', { name: /RITUAL/i })).toBeVisible()
    await expect(header.getByRole('link', { name: /cargar show/i })).toHaveCount(0)
  })

  test('mobile: search icon opens a full-screen solid view with focused input; back arrow closes it', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile-only search view')
    await page.goto('/')

    await page.getByRole('button', { name: 'Buscar' }).click()
    const dialog = page.getByRole('dialog', { name: 'Buscar en Ritual' })
    await expect(dialog).toBeVisible()
    const input = dialog.getByRole('combobox')
    await expect(input).toBeFocused()

    const box = await dialog.boundingBox()
    const viewport = page.viewportSize()!
    expect(box!.width).toBeGreaterThanOrEqual(viewport.width - 1)
    expect(box!.height).toBeGreaterThanOrEqual(viewport.height - 1)
    // Solid background: no blur, no translucent backdrop.
    const styles = await dialog.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { backdrop: cs.backdropFilter, bg: cs.backgroundColor }
    })
    expect(styles.backdrop === 'none' || styles.backdrop === '').toBe(true)
    expect(styles.bg).not.toMatch(/rgba\(.*,\s*0?\.\d+\)$/)

    await dialog.getByRole('button', { name: 'Volver' }).click()
    await expect(dialog).not.toBeVisible()
  })

  test('mobile: / is not needed, Escape closes the view', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile-only search view')
    await page.goto('/')
    await page.getByRole('button', { name: 'Buscar' }).click()
    const dialog = page.getByRole('dialog', { name: 'Buscar en Ritual' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
  })

  test('desktop: header input opens an anchored panel; / and Ctrl+K focus it; Escape closes', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop-only header input')
    await page.goto('/')

    const input = page.getByRole('combobox', { name: 'Buscar shows, artistas o sedes' })
    await expect(input).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await input.click()
    await expect(input).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(input).toHaveAttribute('aria-expanded', 'false')

    await page.locator('body').click({ position: { x: 5, y: 300 } })
    await page.keyboard.press('/')
    await expect(input).toBeFocused()
    await expect(input).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')

    await page.locator('body').click({ position: { x: 5, y: 300 } })
    await page.keyboard.press('Control+k')
    await expect(input).toBeFocused()
  })

  test('desktop nav shows Inicio, Archivo, Números with aria-current', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop-only top nav check')
    await page.goto('/coleccion')
    await expect(page.getByRole('link', { name: 'Archivo' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current', 'page')
  })
})
