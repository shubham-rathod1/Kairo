import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  /** Postgres connections this API process may hold. Postgres allows 100 in all by default. */
  PG_POOL_MAX: z.coerce.number().int().positive().default(10),
  /** Stop a runaway query after this long (ms) so it can't hold a connection. 0 = no limit. Migrations ignore it. */
  PG_STATEMENT_TIMEOUT_MS: z.coerce.number().int().nonnegative().default(15000),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGINS: z.string().default('*'),
  /** template (free, default) | llm (cheap model, wired later) */
  PLAN_ENGINE: z.enum(['template', 'llm']).default('llm'),
  /** Only read when PLAN_ENGINE=llm. Without it the API falls back to templates. */
  ANTHROPIC_API_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  AI_MODEL: z.string().default('claude-haiku-5-5'),
  /**
   * Order to try AI providers in. Only ones with a key are used. Kairo runs on Groq only (Dec 2026
   * decision: free tier first, Groq's pay-as-you-go Developer plan when it outgrows that). Claude,
   * Bedrock and Gemini stay in the code but are used only if listed here and keyed.
   */
  AI_PROVIDERS: z.string().default('groq'),
  /** Groq (console.groq.com). It does not train on API data, so it may see journal and spending text. */
  GROQ_API_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  /**
   * Groq models. Chat and plans start on GROQ_MODEL, the light jobs (journal, money, report, meal
   * estimates) on GROQ_FAST_MODEL. Each model has its own free daily allowance (about 100 requests and
   * 200k tokens a day each, Dec 2026), so when one is used up or busy the call moves to the backups and
   * then the other main model. Comma-separated backups.
   */
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  GROQ_FAST_MODEL: z.string().default('openai/gpt-oss-20b'),
  GROQ_BACKUP_MODELS: z.string().default('qwen/qwen3.8-27b'),
  /** 0 on Groq's free tier. On the Developer plan set the 120B list prices (0.15 and 0.6) so the budget counts them. */
  GROQ_PRICE_IN_PER_M: z.coerce.number().nonnegative().default(0),
  GROQ_PRICE_OUT_PER_M: z.coerce.number().nonnegative().default(0),
  /** Google Gemini (free tier, aistudio.google.com). Free-tier requests may be used by Google for training, */
  /** so Gemini only ever sees plan requests (no journal or spending text) unless GEMINI_PAID=true. */
  GEMINI_API_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  /** Meal estimates from the model (the sparkle on Log meal) only for trial and Pro. Off: everyone gets them. */
  FOOD_ESTIMATE_PRO: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  GEMINI_PAID: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Bedrock model id (anthropic. prefix) and region. */
  BEDROCK_MODEL: z.string().default('anthropic.claude-haiku-5-5'),
  AWS_REGION: z.string().default('us-east-1'),
  /** Bedrock auth: a Bedrock API key, or an IAM access key pair, or a named AWS profile. */
  BEDROCK_API_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  AWS_ACCESS_KEY_ID: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  AWS_SECRET_ACCESS_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  AWS_PROFILE: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  /** AI-built plans per user per day; beyond this the template is used. */
  AI_DAILY_PLAN_CAP: z.coerce.number().int().nonnegative().default(3),
  /** Days of full AI for every new account before Kairo Pro is needed. */
  AI_TRIAL_DAYS: z.coerce.number().int().nonnegative().default(7),
  /**
   * Google sign-in: the OAuth client ids the app's Google ID tokens may be issued for, comma-separated.
   * The Web client id (the one the app passes as webClientId) is the token's audience. Unset = Google sign-in off.
   */
  GOOGLE_CLIENT_IDS: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : [])),
  /** RevenueCat: the webhook's Authorization header value, and a secret API key (sk_...) to read subscriber status. */
  REVENUECAT_WEBHOOK_AUTH: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  REVENUECAT_SECRET_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  /** RevenueCat entitlement id that means Pro. */
  REVENUECAT_ENTITLEMENT: z.string().default('pro'),
  /** Journal insights: on when a key is set, unless switched off here. */
  AI_JOURNAL: z.enum(['on', 'off']).default('on'),
  /** Hard ceiling on model spend per calendar month (UTC). At or over it, every AI job falls back. Only counts once GROQ_PRICE_* are set. */
  AI_MONTHLY_BUDGET_USD: z.coerce.number().nonnegative().default(5),
  /** List prices per million tokens for AI_MODEL (Claude, optional and off by default), for the ledger and the budget. */
  AI_PRICE_IN_PER_M: z.coerce.number().nonnegative().default(0.1),
  AI_PRICE_OUT_PER_M: z.coerce.number().nonnegative().default(0.5),
  /** 64 hex chars (openssl rand -hex 32). Encrypts journal text at rest. Without it a key is derived from JWT_SECRET. */
  JOURNAL_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, 'JOURNAL_KEY must be 64 hex characters')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  /** Optional: send password-reset emails through Resend. Without it, codes are logged (dev only). */
  RESEND_API_KEY: z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined), z.string().optional()),
  /** Sender for reset emails. Its domain must be verified in Resend. An empty line falls back to the default. */
  MAIL_FROM: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined),
    z.string().default('Kairo <noreply.kairo@nitaraatech.com>'),
  ),
  /** Support address shown in account emails. Matches LEGAL_CONTACT.email in the app. */
  MAIL_SUPPORT: z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined), z.string().email().default('support.kairo@nitaraatech.com')),
  /**
   * Opens the admin dashboard (/admin) and /v1/admin/stats. At least 32 characters (openssl rand -hex 32).
   * Unset = both answer 404. Keep it in the password manager with the rest of .env.
   */
  /**
   * Oldest Android build (versionCode) still allowed. Phones on an older build get a full-screen "Update
   * Kairo" that opens Google Play's update. 0 = nobody is forced (the default: a newer build is only a
   * soft prompt). Raise it in deploy/.env and restart the api for a critical fix; no app build needed.
   */
  ANDROID_MIN_BUILD: z.coerce.number().int().nonnegative().default(0),
  ADMIN_TOKEN: z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined), z.string().min(32, 'ADMIN_TOKEN must be at least 32 characters').optional()),
});

export const config = Env.parse(process.env);
export const isProd = config.NODE_ENV === 'production';
