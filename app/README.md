# Kairo app

Expo SDK 56 / React Native 0.85 (Android first, iOS on hold), TypeScript, expo-router.
The root `README.md` has the run and release commands, and `../api` is the backend.

- `src/app`: routes (auth, onboarding, the five tabs, chat, account, legal).
- `src/components`, `src/lib`, `src/store`, `src/theme`: UI, logic (pure and tested), zustand stores, colours.
- Offline first: stores are persisted locally, logs carry `updatedAt / deleted / dirty` and sync to `/v1/sync` (`src/lib/sync.ts`).
- Auth: email + password and Google; access token in memory, refresh token in SecureStore.
- Payments: Google Play through RevenueCat (`docs/play-billing.md` at the repo root).

```bash
pnpm install
pnpm typecheck
pnpm test                # node --test test/*.ts
EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start --web --port 8081
```

Colours live in `src/theme`. Keep the Expo SDK in step with Zeni unless both are upgraded together.
