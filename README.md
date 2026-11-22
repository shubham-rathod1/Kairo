# kairo-api

Backend for the Kairo app (`../kairo-app`). Fastify 5 + Drizzle + Postgres + zod, same family as Zeni's backend.

## Run locally
```bash
pnpm install
cp .env.example .env          # set JWT_SECRET (openssl rand -hex 32)
pnpm db:up                    # Postgres on 127.0.0.1:5544 (won't clash with Zeni)
pnpm db:migrate               # apply SQL migrations in ./drizzle
pnpm dev                      # http://localhost:4000/health
pnpm test                     # integration tests against the local DB
```
Schema change: edit `src/db/schema.ts`, then `pnpm db:generate` and commit the new file in `drizzle/`.

## Auth (production model)
- Passwords: argon2id. Login timing is equalised so unknown emails can't be detected.
- Access token: JWT, 15 min. Refresh token: 256-bit opaque, 30 days, stored only as SHA-256, **rotated on every use**. Replaying a used refresh token revokes the whole session family (stolen-token detection).
- Password reset: 6-digit code by email (Resend if `RESEND_API_KEY` is set, otherwise logged in dev), 15 min expiry, 5 attempts, signs out all devices.
- Change password signs out other devices. Account deletion cascades every row.
- Rate limits: 300/min global, 10/min on register, login, forgot and reset.

## Endpoints
| Method | Path | Notes |
|---|---|---|
| POST | `/v1/auth/register` | `{email,password}` → `{user, accessToken, refreshToken, expiresIn}` |
| POST | `/v1/auth/login` | same response |
| POST | `/v1/auth/refresh` | `{refreshToken}` → new pair |
| POST | `/v1/auth/logout` | `{refreshToken}` |
| POST | `/v1/auth/password/forgot` | `{email}`, always 200 |
| POST | `/v1/auth/password/reset` | `{email, code, password}` → new session |
| GET | `/v1/me` | current user |
| POST | `/v1/me/password` | `{currentPassword, newPassword}` |
| DELETE | `/v1/me` | `{password}` |
| GET | `/v1/profile` | intake answers |
| POST | `/v1/plans` | save intake, generate plan |
| GET | `/v1/plans/latest` | |
| POST | `/v1/sync` | `{since, changes[]}` → `{cursor, changes[]}`; kinds: workouts, meals, transactions, state |

## Plan engine
`src/plans/types.ts` defines `PlanEngine`.
- `TemplatePlanEngine`: free, rule-based, the default and the fallback.
- `LlmPlanEngine` (`PLAN_ENGINE=llm` + `ANTHROPIC_API_KEY`): Claude (`AI_MODEL`, default `claude-haiku-5-5`) writes the words through structured output; rules keep every number (protein, saving %, budget, training days, XP clamped 5-30). It sees a trimmed profile only (first name, age band, income band, diet, habits, dreams). Every reply is checked for shape, diet violations (`src/plans/guardrails.ts`) and unsafe medical or money advice; any failure, timeout (`AI_TIMEOUT_MS`) or refusal returns the template plan with `source: "template:<reason>"`. `AI_DAILY_PLAN_CAP` AI attempts per user per 24 h.
- `AI_PROVIDER=ollama` uses a local model through Ollama (`OLLAMA_URL`, `OLLAMA_MODEL`), free and offline, for testing.
- Before switching it on: `pnpm compare:plans [count]` runs 30 varied profiles through both engines and writes `reports/plan-compare.md` (costs a few cents).

## Deploy
`Dockerfile` builds a slim image that runs migrations then starts. Needs `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `RESEND_API_KEY`.

`users.plan` is `free` for everyone; subscriptions will flip it later.
