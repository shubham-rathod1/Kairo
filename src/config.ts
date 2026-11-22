import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGINS: z.string().default('*'),
  /** template (free, default) | llm (cheap model, wired later) */
  PLAN_ENGINE: z.enum(['template', 'llm']).default('template'),
  /** Only read when PLAN_ENGINE=llm. Without it the API falls back to templates. */
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('claude-haiku-5-5'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  /** AI-built plans per user per day; beyond this the template is used. */
  AI_DAILY_PLAN_CAP: z.coerce.number().int().nonnegative().default(3),
  /** Optional: send password-reset emails through Resend. Without it, codes are logged (dev only). */
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default('Kairo <no-reply@kairo.app>'),
});

export const config = Env.parse(process.env);
export const isProd = config.NODE_ENV === 'production';
