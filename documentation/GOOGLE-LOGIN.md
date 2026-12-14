# Optional Google sign-in

Users and caregivers can link their verified BlinkVaani account to a Google identity. Password sign-in and all local workflows are available without a Google service.

1. Install the optional dependency in the active BlinkVaani environment with `.blinkvaani-env\Scripts\python.exe -m pip install -r google-requirements.txt`.
2. In Google Cloud Console create a web OAuth client, configure its audience, and register the exact callback URL. For the Windows launcher use `http://127.0.0.1:8765/api/google/callback`. Use HTTPS for a network deployment.
3. Set BLINKVAANI_GOOGLE_CLIENT_ID, BLINKVAANI_GOOGLE_CLIENT_SECRET and BLINKVAANI_GOOGLE_REDIRECT_URI outside the project, then restart the server. Keep callback query strings out of proxy access logs.
4. Sign in with your existing password. In Settings, choose **Link my Google account**, select the matching Google email and return to the dashboard. Subsequent visits can use **Sign in with linked Google account**. Settings also allows unlinking.
5. Test a full round trip with the configured provider. Local automated tests stub the provider response and exercise the single-use flow, account binding and session creation. Real provider sign-in requires configured client credentials and a consenting account holder.

The callback exchanges an authorization code with PKCE, verifies the signed Google ID token using Google's Python library, checks its nonce, and identifies the account by its linked Google subject. Attempts expire after five minutes and are bound to an HTTP-only browser cookie. Provider tokens are discarded after verification. Administrator accounts use the administrator authentication flow.

[Google OpenID Connect documentation](https://developers.google.com/identity/openid-connect/openid-connect)

