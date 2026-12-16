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
| POST | `/v1/journal` | `{id, day, text, source, insight?}` → `{entry, quota, tier}`; saves always, adds an AI insight when allowed |
| GET | `/v1/journal` | `?before=YYYY-MM-DD&limit=30`, newest first |
| DELETE | `/v1/journal/:id` | |
| POST | `/v1/billing/revenuecat` | RevenueCat webhook, `Authorization` must equal `REVENUECAT_WEBHOOK_AUTH` |
| GET | `/v1/billing/status` | `{access: {tier: trial|pro|free, trialEndsAt, proUntil, store}}` |
| POST | `/v1/billing/sync` | after a purchase or restore: re-reads RevenueCat, returns `access` |
| GET | `/v1/ai/usage` | `{tier, available, reason?, quotas: {journal, coach}}` |

## Plan engine
`src/plans/types.ts` defines `PlanEngine`.
- `TemplatePlanEngine`: free, rule-based, the default and the fallback.
- `LlmPlanEngine` (`PLAN_ENGINE=llm`, the default, plus `ANTHROPIC_API_KEY` and/or `GROQ_API_KEY`): the model writes the words as schema-checked JSON; rules keep every number (protein, saving %, budget, training days, XP clamped 5-30). It sees a trimmed profile only (first name, age band, income band, diet, habits, dreams). Every reply is checked for shape, diet violations (`src/plans/guardrails.ts`) and unsafe medical or money advice; any failure, timeout (`AI_TIMEOUT_MS`) or refusal returns the template plan with `source: "template:<reason>"`. `AI_DAILY_PLAN_CAP` AI attempts per user per 24 h.
- Before switching it on: `pnpm compare:plans` runs 30 varied profiles through both engines and writes `reports/plan-compare.md` (costs a few cents).

## AI core (all jobs)
- `src/ai/structured.ts` makes every model call: fixed cached system prompt, user data in the user turn, a zod schema the reply must match, low effort, and one row in `ai_usage` per call (tokens and cost).
- `src/ai/quota.ts` holds the business rules: per-tier rolling quotas (`QUOTAS`) and `aiGate`, which checks the switch, the key, `AI_MONTHLY_BUDGET_USD` and the quota. Trial and Pro: chat 10 a day (fair use 200 a month), journal reflection 1 a day, spending check 1, daily report 1, plan refresh 1 a week, meal estimates 15 a day. Free: chat 3 a week and meal estimates 3 a day; everything else is the free rule-based version. `free: false` on `aiGate` keeps a job Pro-only.
- Providers (`src/ai/providers.ts`): Groq only (`AI_PROVIDERS=groq`). Each job tries a list of Groq models: plans, refresh and chat start on `GROQ_MODEL` (`openai/gpt-oss-120b`), the light jobs (journal, money, food, report) on `GROQ_FAST_MODEL` (`openai/gpt-oss-20b`), and each falls to `GROQ_BACKUP_MODELS` (`qwen/qwen3.8-27b`) and then the other gpt-oss model. Groq's free limits are per model (about 100 requests and 200K tokens a day each, for the whole app), so spreading over three models roughly triples the free allowance. gpt-oss runs with low reasoning, Qwen with reasoning off. On Groq's paid Developer plan set `GROQ_PRICE_IN/OUT` (0.15 / 0.60) so `AI_MONTHLY_BUDGET_USD` (default $5) counts the spend. Gemini, Anthropic and Bedrock code stays but is off. The next provider is tried only on outages, throttling (a used-up free allowance is a 429), timeouts and access errors, never on a bad request. Every reply is checked against the zod schema on our side.
- Money read (`POST /v1/money/insight`, `src/money/`): the phone sends this month's category totals; rules work out budget, pace and shares, and the model (trial and Pro, 3 a day) writes the headline and tips. Everyone else, and any rejected reply, gets the free rule-based read.
- `users.plan` is `free` or `pro`. Until Play Billing: `pnpm set-plan <email> pro`.
- `pnpm ai-cost` prints this month's spend by job and the top users.
- `pnpm eval:ai` runs the 80 chat cases in `eval/coach-cases.ts` (own data, app actions, Hindi and Hinglish, off-topic, prompt tricks, medical and money borderlines, crisis) through the real chat pipeline for each Groq model (`--runs groq-120b,groq-20b,groq-qwen,groq-chain`, default the three single models), and writes `reports/ai-eval-<time>.md` with pass rates, tokens, what a reply would cost on Groq's paid plan, and every reply to rate by hand. One model's run uses most of its free daily allowance, so on the free tier run one model a day (`--runs groq-120b`).

## Kairo Pro (trial and subscription)
- `src/billing/access.ts`: every account gets `AI_TRIAL_DAYS` (7) days of the Pro AI allowance. After that AI needs Pro; the rest of the app stays free. Pro = `users.pro_until` in the future (from the store) or `plan = 'pro'` (manual grant).
- Payments go through RevenueCat, which fronts Google Play Billing now and the App Store later with the same code. The app logs in to RevenueCat with the Kairo user id. The webhook and `/v1/billing/sync` both re-read RevenueCat's REST API when `REVENUECAT_SECRET_KEY` is set, so a client can never grant itself Pro.
- RevenueCat setup: entitlement `pro`; products `kairo_pro_monthly` (₹149) and `kairo_pro_yearly` (₹999) in an offering marked current; webhook URL `https://<api>/v1/billing/revenuecat` with an Authorization header value you also put in `REVENUECAT_WEBHOOK_AUTH`.

## Journal
- Text and insight are AES-256-GCM encrypted at rest (`src/journal/crypto.ts`); set `JOURNAL_KEY` once in production. Journal text is redacted from logs.
- `src/journal/insight.ts`: crisis words are checked before any model call and return a fixed support card (`source: "support"`), no coaching. The model returns summary, mood 1-5, tags, wins, struggles, a nudge and up to 2 quests; the nudge and quests go through the diet and safety checks, XP is clamped 5-20, and duplicates of existing quests are dropped. Anything else gives `source: "none"` with a reason, and the entry is still saved.

## Deploy
`Dockerfile` builds a slim image that runs migrations then starts. Needs `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `RESEND_API_KEY`.

`users.plan` is `free` for everyone; subscriptions will flip it later.
