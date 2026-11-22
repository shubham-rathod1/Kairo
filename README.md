# Kairo (Android app)

Self-improvement app with a levelling twist: habits, training, diet, money and dreams turn into daily quests that earn XP, levels, stats and tiers (Ember → Iron → Steel → Storm → Apex → Mythic).

Backend lives in the separate `../kairo-api` repo.

## Stack (mirrors Zeni-app so both work on this Mac)
- Expo SDK 56, React Native 0.85, React 19.2, TypeScript 6, expo-router (Material 3 native bottom tabs on Android)
- Offline-first: zustand game state persisted to `expo-sqlite/kv-store`, `expo-sqlite` tables for synced logs (`updated_at / deleted / dirty`), SecureStore for the auth token. Everything runs in Expo Go (no custom native modules yet).
- zustand + TanStack Query, zod, react-hook-form
- Android: minSdk 26, target/compile 36, Kotlin 2.1.20 (`expo-build-properties`)
- Builds: EAS cloud (`eas.json` profiles development / preview APK / production AAB). No local JDK or Android SDK needed.

## Run
```bash
pnpm install
cp .env.example .env.local   # point EXPO_PUBLIC_API_URL at kairo-api
pnpm typecheck
pnpm start --tunnel           # scan the QR with Expo Go on your Android phone
pnpm web                      # quick browser preview (layout check only)
```

## Layout
- `src/app/(tabs)` Quests, Train, Fuel, Wealth, Status (each tab has its own native stack)
- `src/app/onboarding` welcome + 6 steps (identity, money, body, diet, habits, dreams) + plan reveal
- `src/lib` progress (XP curve, tiers, stats), plan engine, db, api, kv
- `src/theme` design tokens: Material 3 colour roles (dark is the signature look), 4-pt spacing, shape scale, type ramp (Roboto body, Chakra Petch for display numbers), motion
- `src/components` design system: Button, Chip, TextField, OptionRow, XpBar, Section/Surface, QuestRow, StatusCard, LevelUp, Icon (Material on Android, SF Symbols on iOS)
- `src/store/game.ts` profile, plan, quests, XP, stats, streak; `src/lib/plan` offline mirror of the API's template plan engine

UI rules we follow (from Expo's official native-UI skills): platform tab bar and stack headers, Material icons on Android, tonal surfaces instead of borders/shadows, ripple feedback, no emoji icons, entrance animations only for rare moments (plan reveal, level up).

Subscriptions come later; keep paid features behind a single `entitlements` check when they arrive.
