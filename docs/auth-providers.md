# Social Login (OAuth) Providers

Ritual supports OAuth 2.0 / OIDC social login via Supabase Auth (`signInWithOAuth` + PKCE `/auth/callback`) for:

- **Google**
- **Facebook (Meta)**
- **Apple**
- **GitHub** (optional)

Unconfigured providers are hidden behind `NEXT_PUBLIC_OAUTH_PROVIDERS` so production never renders broken buttons.

## Environment Flag

Set `NEXT_PUBLIC_OAUTH_PROVIDERS` as a comma-separated list of enabled providers:

```env
NEXT_PUBLIC_OAUTH_PROVIDERS=google,facebook,apple
```

Supported values: `google`, `facebook`, `apple`, `github`. When unset or empty, no social login buttons are rendered.

## Architecture & Security

- **Client**: `src/domains/auth/components/SocialLoginButtons.tsx` calls `supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })` using `src/core/lib/supabase/client.ts`.
- **PKCE Callback**: `app/auth/callback/route.ts` exchanges the `code` for a session, handles provider cancellations (`error=access_denied` -> `/login?error=oauth_cancelled`), validates `next` with `safeNextPath`, and enforces MFA (`aal2`) via `requiresMfaChallenge` (redirecting to `/login/mfa` when needed).
- **Account Linking**: Supabase Auth automatically links OAuth identities to existing accounts with the same verified email when **Automatic Identity Linking** is enabled in Supabase Auth settings.
- **Demo Account**: Exempt from MFA challenges and unaffected by OAuth.

## Brand Guidelines Followed

- **Google**: [Google Identity Branding Guidelines](https://developers.google.com/identity/branding-guidelines) (`#FFFFFF` background, `#1F1F1F` text, `#747775` border, 4-color G mark).
- **Facebook (Meta)**: [Meta Facebook Login User Experience](https://developers.facebook.com/docs/facebook-login/userexperience) (`#1877F2` background, `#FFFFFF` text, white `f` mark).
- **Apple**: [Apple HIG — Sign in with Apple](https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple) (`#000000` background, `#FFFFFF` text, white Apple mark).
- **GitHub**: [GitHub Logos and Usage](https://github.com/logos) (`#24292F` background, `#FFFFFF` text, white Invertocat mark).

## Provider Setup (Owner Actions)

1. **Supabase Redirect URLs**: In Supabase Dashboard → **Authentication → URL Configuration**, add:
   - `http://localhost:3000/auth/callback`
   - `https://<your-production-domain>/auth/callback`
2. **Google Cloud Console**: Create an OAuth 2.0 Client ID (Web application), add Supabase's callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) as Authorized Redirect URI, and paste Client ID + Secret into Supabase → **Authentication → Providers → Google**. Scopes: `openid email profile`.
3. **Meta for Developers**: Create an App (Consumer / Authenticate and request data), add **Facebook Login**, set Valid OAuth Redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`, and paste App ID + App Secret into Supabase → **Facebook**. Scopes: `email, public_profile`. Note: `email` and `public_profile` are available in Standard Access, while Live Mode requires Business/App Review verification if requesting additional permissions.
4. **Apple Developer**: Register an App ID and a Services ID (Sign in with Apple), configure Return URL `https://<project-ref>.supabase.co/auth/v1/callback`, create a Sign in with Apple Key (`.p8`), and configure Supabase → **Apple**.
5. **GitHub (optional)**: Create an OAuth App in GitHub Developer Settings with Authorization callback URL `https://<project-ref>.supabase.co/auth/v1/callback` and paste Client ID + Secret into Supabase → **GitHub**.
