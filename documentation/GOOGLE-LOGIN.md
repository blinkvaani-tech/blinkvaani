# Google Sign-In & Account Linking

BlinkVaani AI supports **Direct Google Sign-In** (on `/login` and `/register`) as well as linking an existing verified password account in **Settings**.

1. Dependencies are included in `cloud-requirements.txt` and `blinkvaani-requirements.txt` (or install with `.blinkvaani-env\Scripts\python.exe -m pip install -r google-requirements.txt`).
2. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create a **Web application** OAuth 2.0 Client ID and add your exact **Authorized redirect URI(s)**:
   - Production: `https://blinkvaani.in/api/google/callback`
   - Local Windows app: `http://127.0.0.1:8765/api/google/callback`
3. Set `BLINKVAANI_GOOGLE_CLIENT_ID`, `BLINKVAANI_GOOGLE_CLIENT_SECRET`, and `BLINKVAANI_GOOGLE_REDIRECT_URI` in **Render → Environment** (for `blinkvaani.in`) or `.env` locally, then restart the server. Keep callback query strings out of proxy access logs.
4. **Direct Google Sign-In:** New users clicking **Continue with Google** on `/login` or `/register` automatically get a verified `user` or `caregiver` account linked to their verified Google identity and enter `/#Onboarding` or `/#Caregiver dashboard`.
5. **Existing password accounts:** If an email already has a password account, sign in once with your password and click **Link my Google account** under **Settings**. Administrators always use administrator password/authenticator login.
6. Test a full round trip with the configured provider. Local automated tests stub the provider response and exercise PKCE, single-use state, direct account creation, linking/unlinking, and session creation. Real provider sign-in requires configured client credentials and a consenting account holder.

The callback exchanges an authorization code with PKCE, verifies the signed Google ID token using Google's Python library, checks its nonce, and identifies the account by its Google subject. Attempts expire after five minutes and are bound to an HTTP-only browser cookie. Provider tokens are discarded after verification.

[Google OpenID Connect documentation](https://developers.google.com/identity/openid-connect/openid-connect)

