# Kairo

Kairo is a self-improvement app: habits and daily quests, training, diet plans for every community (vegetarian, Jain, vegan, halal and more), money tracking, and a journal. Users share their income, profession, habits and dreams, and Kairo builds a personal plan with AI to help them reach their goals.

## Layout

- `api/` — the Kairo API: Fastify + Postgres (Drizzle), AI plans, money insights and journal insights (Groq free tier by default, Claude optional).
- `app/` — the Kairo app: Expo (React Native) for Android, iOS and web.

## Run locally

API (needs Docker and Node 22+):

```bash
cd api
cp .env.example .env   # then fill in the values
pnpm install
docker compose up -d db
pnpm db:migrate
pnpm dev               # http://localhost:4000
```

App:

```bash
cd app
pnpm install
EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start --web --port 8081
```

See `api/README.md` and `app/README.md` for details.

## Release

Run these from the repo root:

```bash
npm run deploy:api                     # sync api/ to the VPS, rebuild the api container, check /health and /v1/report/daily
npm run build:android                  # new Android APK (EAS, preview profile)
npm run update:android -- "what changed"   # over-the-air update to the test APK and the Play build
npm run release:internal                    # new Play build, straight to Internal testing (docs/play-internal-testing.md)
npm run rollback:android               # roll both channels back to the build's embedded code
```
