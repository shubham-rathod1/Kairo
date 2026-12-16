# Kairo

Kairo is a self-improvement app: habits and daily quests, training, diet plans for every community (vegetarian, Jain, vegan, halal and more), money tracking, and a journal. Users share their income, profession, habits and dreams, and Kairo builds a personal plan with AI to help them reach their goals.

## Layout

- `api/` — the Kairo API: Fastify + Postgres (Drizzle), AI chat, plans, money insights and journal insights (Groq: gpt-oss-120b, with gpt-oss-20b and Qwen as fallbacks).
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

Dev and prod are separate (API, database, app channel). Full guide: [docs/environments.md](docs/environments.md).

```bash
git checkout dev
npm run ship:dev -- "what changed"     # dev API + OTA update to the test APK
npm run promote -- "what changed"      # tested dev -> main, prod API + OTA update to the Play build
npm run build:dev                      # new test APK (native changes)
npm run release:prod                   # new Play build to Internal testing (native changes, on main)
```
