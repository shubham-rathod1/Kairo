# Shipping Kairo to Play internal testing

This is the **prod** side. Test on dev first: [environments.md](environments.md).

Two kinds of release, both from the repo root on the Mac:

| What changed | Command | How testers get it |
|---|---|---|
| Native: new package, `app.json`, plugin, sound, icon, permission | `npm run release:prod` (on `main`) | Play Store update (a few minutes to an hour after the build) |
| JS only: screens, text, logic, styles | `npm run promote -- "what changed"` (from `dev`) | Next time they open the app, applied on the open after that |

`release:internal` builds the `.aab` on EAS (`production` profile, versionCode bumped automatically) and then uploads it to the **Internal testing** track with status **completed**, so it rolls out straight away. `promote` merges `dev` into `main`, deploys the prod API and sends the JS update to the `production` channel (Play build) only; the test APK (`preview` channel) is dev and gets `npm run update:dev`.

Not sure which one? `runtimeVersion` is a fingerprint of the native code. Run `cd app && npx expo-updates fingerprint:generate --platform android` (or just compare `npx eas-cli@latest update:list` with `build:list`): if the fingerprint differs from the installed build, it needs `release:internal`; an OTA would never reach it.

Other commands: `npm run build:play` (build only), `npm run submit:play` (upload the latest build only), `npm run rollback:prod` (Play build back to the JS inside the installed build).

## One-time setup (owner does this)

The first `.aab` had to be uploaded by hand in Play Console. That is done. What's left:

1. **Google Cloud** (console.cloud.google.com, the same project as RevenueCat is fine): APIs & Services > Library > enable **Google Play Android Developer API**.
2. IAM & Admin > Service accounts > **Create service account**, name `play-upload`. No Google Cloud roles needed. Done.
3. Open it > Keys > Add key > Create new key > **JSON**. Save the file as
   `app/.secrets/play-service-account.json` in the Kairo folder. That folder is gitignored; never commit or share the file.
4. **Play Console > Users and permissions > Invite new users**: paste the service account's email (`play-upload@<project>.iam.gserviceaccount.com`). Under App permissions add Kairo and tick **Release apps to testing tracks** (and **View app information**). Invite user. No email confirmation is needed for service accounts.
5. Wait a few minutes (sometimes up to a day for new service accounts), then run `npm run release:internal`.

If the RevenueCat service account already exists, you can reuse its JSON instead: give it the extra **Release apps to testing tracks** permission and copy its key to the path above.

## Google sign-in on Play builds

Play re-signs the app with its own key, so its SHA-1 is different from the EAS keystore used for the test APK. Without it "Continue with Google" fails with DEVELOPER_ERROR on Play installs.

1. Play Console > Kairo > **Test and release > App integrity > App signing**: copy the **App signing key certificate SHA-1**.
2. Google Cloud (the new Kairo sign-in project) > APIs & Services > Credentials > **Create credentials > OAuth client ID > Android**, package `com.nitara.kairo`, paste that SHA-1. Keep the existing Android client (EAS SHA-1) too; both can live side by side. Nothing changes in the app or the server: they use the Web client id.

## Link for testers

Play Console > Kairo > **Test and release > Testing > Internal testing > Testers** tab. Tick the email list that holds your testers (each tester's Gmail must be on it), Save, then under **How testers join your test** press **Copy link** (looks like `https://play.google.com/apps/internaltest/...`). Testers open it on the phone signed in to that Gmail, tap **Accept invite**, then **Download it on Google Play**.

After that, Play shows new versions as normal updates (Play Store > profile > Manage apps & device > Updates, or auto-update).

Notes:
- Kairo Dev (the test APK) and the Play build install side by side. Only a test APK from before the split (named plain Kairo, `com.nitara.kairo`) must be uninstalled first: same package, different signing key.
- Builds read the same `EXPO_PUBLIC_*` values as the test APK (eas.json `production.env` mirrors `preview.env`; keep them in sync). The RevenueCat key lives in EAS env (`eas env:create ... --environment production --environment preview`), see play-billing.md.
- If a submit ever fails with "Only releases with status draft may be created on draft app", set `releaseStatus` to `draft` in `app/eas.json` and press Review release > Start rollout in Play Console once.
