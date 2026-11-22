# Kairo (Android app)

Self-improvement app with a levelling twist: habits, training, diet, money and dreams turn into daily quests that earn XP, levels, stats and tiers (Ember → Iron → Steel → Storm → Apex → Mythic).

Backend lives in the separate `../kairo-api` repo.

## Stack (mirrors Zeni-app so both work on this Mac)
- Expo SDK 56, React Native 0.85, React 19.2, TypeScript 6, expo-router (Material 3 native bottom tabs on Android)
- Offline-first: zustand stores persisted to `expo-sqlite/kv-store`; every log row carries `updatedAt / deleted / dirty`. Everything runs in Expo Go (no custom native modules yet).
- Auth: email + password against kairo-api. Short-lived access token in memory, rotating refresh token in SecureStore (Android Keystore). 401s refresh once transparently; a dead refresh token signs the user out. Sign up, sign in, forgot/reset by 6-digit code, change password, sign out, delete account.
- Sync (`src/lib/sync.ts`): pushes dirty workouts, meals, transactions and game progress to `/v1/sync`, pulls changes since the last cursor, last write wins. Runs on launch, on foreground and 3 s after any change. A returning user signing in on a new phone gets their plan, logs and XP back.
- zustand + TanStack Query, zod, react-hook-form
- Android: minSdk 26, target/compile 36, Kotlin 2.1.20 (`expo-build-properties`)
- Builds: EAS cloud (`eas.json` profiles development / preview APK / production AAB). No local JDK or Android SDK needed.

## Run
```bash
pnpm install
cp .env.example .env.local   # point EXPO_PUBLIC_API_URL at kairo-api
cd ../kairo-api && pnpm db:up && pnpm db:migrate && pnpm dev   # API on :4000
pnpm typecheck
pnpm start --tunnel           # scan the QR with Expo Go on your Android phone
pnpm web                      # quick browser preview (layout check only)
```

## Layout
- `src/app/(auth)` welcome, sign up, sign in, forgot, reset (shown only when signed out, via `Stack.Protected`)
- `src/app/onboarding` 6 steps (identity, money, body, diet, habits, dreams) + plan reveal (signed in, no plan yet)
- `src/app/(tabs)` Quests, Train (+ log workout), Fuel (+ log meal, diet-aware food picks), Wealth (+ add transaction, monthly budget), Status (stats, tiers, account)
- `src/app/account` reminders, change password, delete account
- Reminders (`src/lib/reminders.ts`, expo-notifications, local only): morning quests, training days, meal check, streak saver, Sunday money review. Scheduled as one-off notifications for the next 7 days and rebuilt on every change, so anything already done is skipped (no streak nag once quests are cleared, no meal nudge once protein is hit, workout pings only on split days). Tapping one opens the matching tab.
- Logging auto-completes the matching quest: a workout clears the training quest, any expense clears "Log every expense", reaching the protein target clears the protein quest.
- `src/lib` progress (XP curve, tiers, stats), plan engine, db, api, kv
- `src/theme` design tokens: Material 3 colour roles (dark is the signature look), 4-pt spacing, shape scale, type ramp (Roboto body, Chakra Petch for display numbers), motion
- `src/components` design system: Button, Chip, TextField, OptionRow, XpBar, Section/Surface, QuestRow, StatusCard, LevelUp, Icon (Material on Android, SF Symbols on iOS)
- `src/store/game.ts` profile, plan, quests, XP, stats, streak; `src/lib/plan` offline mirror of the API's template plan engine

UI rules we follow (from Expo's official native-UI skills): platform tab bar and stack headers, Material icons on Android, tonal surfaces instead of borders/shadows, ripple feedback, no emoji icons, entrance animations only for rare moments (plan reveal, level up).

Subscriptions come later; keep paid features behind a single `entitlements` check when they arrive.
