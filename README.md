# Kairo (Android app)

Self-improvement app with a levelling twist: habits, training, diet, money and dreams turn into daily quests that earn XP, levels, stats and tiers (Ember → Iron → Steel → Storm → Apex → Mythic).

Backend lives in the separate `../kairo-api` repo.

## Stack (mirrors Zeni-app so both work on this Mac)
- Expo SDK 56, React Native 0.85, React 19.2, TypeScript 6, expo-router (Material 3 native bottom tabs on Android)
- Offline-first: `expo-sqlite` for logs (synced tables carry `updated_at / deleted / dirty`), MMKV for settings, SecureStore for the auth token
- zustand + TanStack Query, zod, react-hook-form
- Android: minSdk 26, target/compile 36, Kotlin 2.1.20 (`expo-build-properties`)
- Builds: EAS cloud (`eas.json` profiles development / preview APK / production AAB). No local JDK or Android SDK needed.

## Run
```bash
pnpm install
cp .env.example .env.local   # point EXPO_PUBLIC_API_URL at kairo-api
pnpm typecheck
npx eas-cli@latest build --profile development --platform android   # once, installs the dev client on your phone
pnpm start                    # then open the dev client
```

## Layout
- `src/app/(tabs)` Quests, Train, Fuel, Wealth, Status
- `src/app/onboarding.tsx` intake (profession, income, body, diet, habits, dreams)
- `src/lib` db, api, storage, ranks (XP curve and tiers)
- `src/constants/theme.ts` all colours (dark is the main look)

Subscriptions come later; keep paid features behind a single `entitlements` check when they arrive.
