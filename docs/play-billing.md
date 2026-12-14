# Kairo Pro on Google Play

How payments work, what to click in Google Play Console and RevenueCat, and how to test with a license tester. Package: `com.nitara.kairo`. Product: one subscription `kairo_pro` with base plans `monthly` (₹149) and `yearly` (₹1,199). Outside India: $4.99 a month, $39.99 a year. Entitlement: `pro`.

## Go-live order (resume here)

Status on 2026-12-03: code done on branch `play-billing`, nothing set up in Play Console or RevenueCat yet. Paused until the nitaraatech.com website is up. Do these in order; details for each are in sections A to E below.

1. **Play Console**: create app Kairo (App, Free). Settings > Payments profile. On the Mac run `npm run build:play`, upload the `.aab` to Internal testing with Play App Signing. Subscriptions unlock only after this upload. (A1 to A6)
2. **Subscriptions**: Monetize > Subscriptions > create `kairo_pro`, base plans `monthly` ₹149 and `yearly` ₹1,199, activate both. No Play free trial (the server already gives 7 days). (A8 to A10)
3. **Google Cloud**: new project, enable Google Play Android Developer API and Google Play Developer Reporting API, service account `revenuecat`, download the JSON key. Keep it out of git. (B1 to B4)
4. **Play Console > Users and permissions**: invite the service account email with View app information, View financial data, Manage orders and subscriptions. (B5)
5. **RevenueCat** (free): project, Android app with package `com.nitara.kairo`, upload the JSON key. Wait for "Valid credentials" (can take 24 to 36 hours). (C1, C2)
6. **RevenueCat catalog**: import `kairo_pro:monthly` and `kairo_pro:yearly`; entitlement `pro` with both; offering `default` (current) with Monthly and Annual packages. (C3 to C5)
7. **Keys**: public `goog_...` app key via `eas env:create`; secret `sk_...` (V1) as `REVENUECAT_SECRET_KEY` in `/opt/kairo-api/deploy/.env`, then `npm run deploy:api`. Rebuild with `npm run build:play` and upload. (C6, D)
8. **License testers**: add your Gmail (A6, A7), install from the Internal testing link, test buy, cancel, restore. (E)

## How it works

1. Every new account gets 7 days of AI free (server side, `AI_TRIAL_DAYS`). No Google Play free trial, so people aren't given two.
2. The app logs in to RevenueCat with the Kairo user id, shows the plans from the RevenueCat offering, and Google Play takes the payment.
3. Right after paying, the app calls `POST /v1/billing/sync`. The server reads RevenueCat itself with the secret key and turns Pro on. The app's word alone never grants Pro.
4. Renewals, cancellations and refunds: the server re-reads RevenueCat every 12 hours for subscribers, and every 10 minutes once a paid period has ended. RevenueCat webhooks are not needed (they need a real HTTPS domain, which the IP-only server doesn't have). They still work if a domain is added later.
5. Pending payments (UPI, cash): the app shows "being processed" and turns Pro on by itself when Google confirms, even after a restart.

## A. Google Play Console (play.google.com/console)

1. Pay the one-time $25 developer fee and verify your identity if not done.
2. **Create app**: name Kairo, App, Free, accept declarations.
3. **Set up payments**: Settings > Payments profile. Create or link a payments (merchant) profile. Without it you can't create subscriptions.
4. On the Mac, build the Play version: `npm run build:play`. Download the `.aab` from the EAS link it prints.
5. **Testing > Internal testing > Create new release**. Accept Play App Signing, upload the `.aab`, name it, Save, Review release, Start rollout. (This first upload is what unlocks subscriptions.)
6. **Internal testing > Testers**: create a list with your Gmail and your friend's. Save. Copy the "Join on the web" link.
7. **License testing** (Settings, the page for all apps, then License testing): add the same Gmails, response "RESPOND_NORMALLY". Save.
8. **Monetize with Play > Products > Subscriptions > Create subscription**: Product ID `kairo_pro`, name "Kairo Pro". Add benefits (optional).
9. Inside it, **Add base plan**: ID `monthly`, Auto-renewing, 1 month, grace period 7 days, price ₹149 (use "Update prices" to set other countries: $4.99 in the US). Activate.
10. **Add base plan**: ID `yearly`, Auto-renewing, 1 year, price ₹1,199 ($39.99 in the US). Activate. Don't add offers.

## B. Google Cloud service account (lets RevenueCat check purchases)

1. console.cloud.google.com: create a project "kairo-billing".
2. APIs & Services > Enable: **Google Play Android Developer API** and **Google Play Developer Reporting API**.
3. IAM & Admin > Service accounts > Create: name `revenuecat`. Roles: **Pub/Sub Admin** and **Monitoring Viewer**. Done.
4. Open it > Keys > Add key > JSON. Keep the downloaded file safe (don't commit it).
5. Play Console > **Users and permissions > Invite new users**: the service account's email. App permissions for Kairo: View app information, View financial data, Manage orders and subscriptions. Invite.
6. To let `npm run release:internal` upload builds for you, see [play-internal-testing.md](play-internal-testing.md).

Google can take up to 24 to 36 hours before a new service account works. RevenueCat shows "Valid credentials" when it does.

## C. RevenueCat (app.revenuecat.com, free until $2.5k a month revenue)

1. Create project **Kairo**. Add app > **Google Play Store**: package `com.nitara.kairo`, upload the JSON from B4.
2. In the same app page, **Google developer notifications**: pick a topic (or let RevenueCat create one), copy the topic ID. Paste it in Play Console > Monetize with Play > Monetization setup > Real-time developer notifications > Topic name. Save, then "Send test notification".
3. **Product catalog > Products > Import**: import `kairo_pro:monthly` and `kairo_pro:yearly`.
4. **Entitlements > New**: identifier `pro` (exactly). Attach both products.
5. **Offerings > New**: identifier `default`, make it Current. Add packages: Monthly (`$rc_monthly`) with `kairo_pro:monthly`, Annual (`$rc_annual`) with `kairo_pro:yearly`.
6. **API keys**: copy the **Google public SDK key** (`goog_...`). Then **+ New secret API key**, name `kairo-server`, API version **V1**, copy it (`sk_...`).

## D. Put the keys in (Mac)

1. App key (safe to share, it's public):
   ```
   cd app
   npx eas-cli@latest env:create --name EXPO_PUBLIC_REVENUECAT_ANDROID_KEY --value goog_XXXX --environment production --environment preview --visibility plaintext
   ```
2. Server key (secret): add to the VPS file `/opt/kairo-api/deploy/.env`:
   ```
   REVENUECAT_SECRET_KEY=sk_XXXX
   ```
   then `npm run deploy:api` (this also ships the new billing code).
3. New build with the key: `npm run build:play`, then upload it to Internal testing (A5) or run `npm run submit:play` once B6 is done.

## E. Test with a license tester

Use a phone signed in to a Gmail from A6 and A7.

1. Uninstall any old Kairo (the old sideloaded APK has a different package and signature).
2. Open the "Join on the web" link from A6, accept, then install Kairo from the Play Store link on that page.
3. Sign in, open **Status > Kairo Pro**. You should see Monthly ₹149 and Yearly ₹1,199 (Yearly preselected with "Save 33%"). If you see "Subscriptions open soon", the app key from D1 is missing from the build.
4. Tap **Get Pro**. In the Google sheet pick **Test card, always approves**. Pro turns on and the screen closes. Status shows Pro.
5. Check RevenueCat > Customers: the customer id is the Kairo user id, with `pro` active.
6. Test renewals are fast: monthly renews every 5 minutes, yearly every 30 minutes, up to 6 times, then it ends.
7. **Cancel**: Kairo Pro > Manage subscription > Cancel. Pro stays until the paid period ends, then goes off within about 10 minutes of the next app open.
8. **Pending payment**: buy with **Slow test card, approves after a few minutes**. You get "being processed"; close the app. Reopen after a few minutes: Pro is on.
9. **Declined**: **Test card, always declines** shows "Google Play could not use this payment method".
10. **Restore**: sign out and back in (or reinstall), Kairo Pro > Restore purchases. Pro comes back.
11. **Refund**: Play Console > Order management > find the test order > Refund (with revoke). Pro goes off within 12 hours (or right away on Restore).

License testers are never charged.

## Before production (not needed for internal testing)

- App content: privacy policy URL, planned on nitaraatech.com (the app uses the microphone), Data safety form, account deletion web link (Play requires one for apps with sign-up), target audience, content rating.
- Store listing: icon, feature graphic, phone screenshots, short and full description.
- New personal developer accounts must run a closed test with at least 12 testers for 14 days before production access.

## Prices (Dec 2026)

| Plan | India | Outside India |
| --- | --- | --- |
| Monthly (`monthly`) | ₹149 | $4.99 |
| Yearly (`yearly`) | ₹1,199 (was ₹999) | $39.99 (was $29.99) |

Why: AI now runs on Claude Haiku 5.5 (paid). A Pro user costs about ₹12.6 a month in AI; after 18% GST and Play's 15% a monthly payer brings in about ₹107 and a yearly payer about ₹72 a month (₹60 at the old ₹999). Plan: https://claude.ai/artifact/FvaegCxApV9NdLD6Q8gPDE

To change the yearly price: Play Console > Monetize > Subscriptions > `kairo_pro` > base plan `yearly` > Edit prices > India ₹1,199, then set the US to $39.99 and use "Update prices" for the other countries. Do the same for `monthly` outside India ($4.99). New buyers pay the new price; people already subscribed keep their old price unless you choose to move them. Nothing changes in RevenueCat (it reads prices from Play) or in the app (the paywall shows the store's price and works out the "Save %" itself).
