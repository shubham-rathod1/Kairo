# Google sign-in

"Continue with Google" sits at the top of the Sign in and Create account screens. One tap signs in, or
creates the account if it is new. Email + password still works.

## How it works

1. The app opens Google's native account picker (`@react-native-google-signin/google-signin`) and gets a
   Google **ID token**.
2. It sends the token to `POST /v1/auth/google`. The API checks it with Google's public keys (signature,
   issuer, expiry, audience = our Web client id) and that Google has verified the email.
3. The API finds the account by Google id, else by email, else creates one, and returns a normal Kairo session.

Linking rule: if a password account already uses that email, Google is linked to it and **the old password
and old sessions stop working**. Kairo never verified emails at sign-up, so someone could have registered
another person's address first; Google has verified it, so the Google owner wins. They can set a new
password any time in Settings > Set a password, or with Forgot password.

Accounts made with Google have no password: Settings shows "Set a password" (no current password asked),
and Delete account asks them to type DELETE instead of a password.

## One-time setup in Google Cloud (about 10 minutes)

Use https://console.cloud.google.com, one project for Kairo (the Play billing project is fine).

1. **Google Auth Platform > Branding** (the consent screen): app name Kairo, support email, developer email.
   Under Authorized domains add `nitaraatech.com`, and set the privacy policy and terms links.
2. **Audience**: User type External. Press **Publish app** (In production). Only the basic scopes
   (email, profile, openid) are used, so Google does not need to review it.
3. **Clients > Create client > Web application**, name "Kairo web (token audience)". No URIs needed.
   Copy its **Client ID** (ends in `.apps.googleusercontent.com`). This is the id used everywhere below.
4. **Clients > Create client > Android**, name "Kairo Android EAS", package `com.nitara.kairo`, and the
   **SHA-1** of the EAS keystore. Get it on the Mac:
   `cd app && npx eas-cli@latest credentials -p android` > production/preview build profile > look for
   "SHA1 Fingerprint".
5. Once the app is on Google Play: **another Android client**, name "Kairo Android Play", same package, with
   the SHA-1 from Play Console > Test and release > App integrity > **App signing key certificate**.
   (Play re-signs the app, so Play installs need this one; without it Google sign-in fails on Play builds
   with "not set up for this build".)

6. For the test app **Kairo Dev**: **another Android client**, name "Kairo Dev Android", package
   `com.nitara.kairo.dev`, with the SHA-1 of its own EAS keystore (created by the first `npm run build:dev`):
   `cd app && npx eas-cli@latest credentials -p android` > **preview** > "SHA1 Fingerprint".
   Same Google Cloud project as the Web client; the Web client id, app and server stay as they are.

Android clients have no id to copy: Google matches them by package + SHA-1.

## Put the Web client id in two places

- **App**: in `app/eas.json`, set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in both `preview` and `production`
  to the Web client id. For a local dev build, also add it to `app/.env`.
  If it is empty the Google button is simply hidden.
- **Server**: on the VPS in `/opt/kairo-api/.env` add `GOOGLE_CLIENT_IDS=<web client id>`, then deploy.
  If it is empty the API answers "Google sign-in is not available yet".

## What has to be built and deployed

- **API**: `npm run deploy:api`. The container runs the new migration (`0003_google_sign_in`: password
  becomes optional, adds `google_sub`) on start. It only adds; nothing is dropped.
- **App**: a **new APK/AAB is required** (new native module, so the EAS fingerprint changes; an EAS
  Update will not reach old builds). `npm run build:android` for the test APK, `npm run build:play` for Play.
  Install the new APK over the old one.

## Troubleshooting

- "Google sign-in is not set up for this build yet": the SHA-1 of the build you installed is not on an
  Android client in step 4/5 (or the package name differs). Google can take a few minutes to pick up a new client.
- "Google sign-in failed": the server's `GOOGLE_CLIENT_IDS` does not contain the app's Web client id.
- iOS (on hold): needs an iOS client and the plugin entry
  `["@react-native-google-signin/google-signin", { "iosUrlScheme": "com.googleusercontent.apps.<id>" }]` in app.json.
