import { aiConfigured } from '../ai/providers.js';
import { config } from '../config.js';
import { ClaudePlanModel } from './claude-model.js';
import { LlmPlanEngine } from './llm-engine.js';
import { TemplatePlanEngine } from './template-engine.js';
import type { PlanEngine } from './types.js';

type Logger = { warn: (obj: object, msg: string) => void };

const template = new TemplatePlanEngine();
let llm: LlmPlanEngine | null = null;

/** The engine for this request. AI only when switched on, keyed, and the user is under today's cap. */
export function getPlanEngine(opts: { aiPlansToday: number; overBudget?: boolean; log?: Logger }): PlanEngine {
  if (config.PLAN_ENGINE !== 'llm') return template;
  if (!aiConfigured()) {
    opts.log?.warn({}, 'PLAN_ENGINE=llm but no AI provider has credentials; using templates');
    return template;
  }
  if (opts.aiPlansToday >= config.AI_DAILY_PLAN_CAP || opts.overBudget) return template;
  llm ??= new LlmPlanEngine(new ClaudePlanModel(), opts.log);
  return llm;
}
