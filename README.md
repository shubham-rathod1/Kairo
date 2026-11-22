# kairo-api

Backend for the Kairo app (`../kairo-app`). Fastify 5 + Drizzle + Postgres + zod, same family as Zeni's backend.

## Run locally
```bash
pnpm install
cp .env.example .env          # set JWT_SECRET
pnpm db:up                    # Postgres on 127.0.0.1:5544 (won't clash with Zeni)
pnpm db:push                  # create tables
pnpm dev                      # http://localhost:4000/health
```

## Endpoints
- `POST /v1/auth/register`, `POST /v1/auth/login` → `{ token }` (argon2 + JWT)
- `GET /v1/profile`, `POST /v1/plans` (save intake, generate plan), `GET /v1/plans/latest`
- `POST /v1/sync` `{ since, changes[] }` → `{ cursor, changes[] }` (offline-first, last-write-wins)

## Plan engine
`src/plans/types.ts` defines `PlanEngine`. `TemplatePlanEngine` is free and rule-based (default).
Set `PLAN_ENGINE=llm` once an `LlmPlanEngine` is added: it should call a cheap model, validate the JSON
against `Plan`, and fall back to the template on failure. Routes and the app don't change.

`users.plan` is `free` for everyone; subscriptions will flip it later.
