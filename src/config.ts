import { z } from 'zod';

const Env = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(16),
  PLAN_ENGINE: z.enum(['template', 'llm']).default('template'),
});

export const config = Env.parse(process.env);
