import { bigint, boolean, date, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  /** Null for accounts that only ever signed in with Google. */
  passwordHash: text('password_hash'),
  /** Google account id (the ID token's `sub`) once the user has signed in with Google. */
  googleSub: text('google_sub').unique(),
  /** 'pro' here is a manual, never-expiring grant (pnpm set-plan). Paid Pro lives in pro_until. */
  plan: text('plan').notNull().default('free'),
  /** End of the paid Pro period, from the store via RevenueCat. Null = never subscribed. */
  proUntil: ts('pro_until'),
  /** play_store | app_store | promotional | ... as RevenueCat reports it. */
  proStore: text('pro_store'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

/** Opaque, rotating refresh tokens. Only a SHA-256 hash is stored. */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    family: uuid('family').notNull(),
    userAgent: text('user_agent'),
    expiresAt: ts('expires_at').notNull(),
    revokedAt: ts('revoked_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('refresh_tokens_user_idx').on(t.userId), index('refresh_tokens_family_idx').on(t.family)],
);

/** Six-digit reset codes (hashed), short-lived, with an attempt limit. */
export const passwordResets = pgTable(
  'password_resets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: ts('expires_at').notNull(),
    usedAt: ts('used_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('password_resets_user_idx').on(t.userId)],
);

/**
 * Failed sign-ins per email address, for the account lockout. Keyed by the typed address (not the
 * user id) so unknown addresses lock the same way and the lockout can't reveal which accounts exist.
 */
export const loginThrottle = pgTable('login_throttle', {
  email: text('email').primaryKey(),
  failures: integer('failures').notNull().default(0),
  lastFailureAt: ts('last_failure_at').notNull().defaultNow(),
  lockedUntil: ts('locked_until'),
});

/** Intake answers: profession, income, body, diet, habits, dreams. Flexible JSON on purpose. */
export const profiles = pgTable('profiles', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  data: jsonb('data').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const plans = pgTable(
  'plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    engine: text('engine').notNull(),
    data: jsonb('data').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('plans_user_idx').on(t.userId, t.createdAt)],
);

/**
 * Generic sync store mirroring the app's local records (workouts, meals, transactions, game state).
 * Last-write-wins on updated_at (ms, set on device). server_seen_at is the pull cursor.
 */
export const records = pgTable(
  'records',
  {
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    id: text('id').notNull(),
    data: jsonb('data').notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
    deleted: boolean('deleted').notNull().default(false),
    serverSeenAt: bigint('server_seen_at', { mode: 'number' }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind, t.id] }), index('records_cursor_idx').on(t.userId, t.serverSeenAt)],
);

/**
 * One row per model call (or per call the guardrails skipped). Drives per-user quotas,
 * the monthly spend cap and the cost report. Cost is in micro-dollars.
 */
export const aiUsage = pgTable(
  'ai_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    /** plan | journal | coach | refresh */
    job: text('job').notNull(),
    model: text('model').notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    cachedTokens: integer('cached_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    costMicros: integer('cost_micros').notNull().default(0),
    /** ok | fallback:<reason> */
    outcome: text('outcome').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('ai_usage_user_job_idx').on(t.userId, t.job, t.createdAt), index('ai_usage_created_idx').on(t.createdAt)],
);

/**
 * Daily journal. Text and the AI insight are encrypted at rest (see src/journal/crypto.ts);
 * only the mood score and day stay readable so trends can be queried.
 */
export const journalEntries = pgTable(
  'journal_entries',
  {
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    /** Client-made id, so an entry written offline keeps its id when it reaches the server. */
    id: text('id').notNull(),
    day: date('day', { mode: 'string' }).notNull(),
    /** voice | typed */
    source: text('source').notNull(),
    textEnc: text('text_enc').notNull(),
    insightEnc: text('insight_enc'),
    mood: smallint('mood'),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] }), index('journal_user_day_idx').on(t.userId, t.day)],
);
