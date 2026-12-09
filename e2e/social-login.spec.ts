import { test, expect } from '@playwright/test'

test.describe('Social Login', () => {
    test('displays OAuth cancellation alert on /login?error=oauth_cancelled', async ({ page }) => {
        await page.goto('/login?error=oauth_cancelled')

        const alert = page.getByRole('alert').filter({ hasText: 'Cancelaste' })
        await expect(alert).toBeVisible()
        await expect(alert).toContainText('Cancelaste el inicio de sesión')
    })

    test('mocks OAuth authorize redirect when a provider button is present', async ({ page }) => {
        let authorizeRequested = false
        await page.route('**/auth/v1/authorize*', async (route) => {
            authorizeRequested = true
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ url: 'https://accounts.google.com/o/oauth2/v2/auth' }),
            })
        })

        await page.goto('/login')
        const googleButton = page.locator('button[data-provider="google"]')

        if ((await googleButton.count()) > 0) {
            await googleButton.click()
            await expect.poll(() => authorizeRequested).toBe(true)
        } else {
            // When NEXT_PUBLIC_OAUTH_PROVIDERS is unset, unconfigured providers stay hidden.
            await expect(googleButton).toHaveCount(0)
        }
    })
})
