import { config } from '../config.js';
import { ClaudePlanModel } from './claude-model.js';
import { LlmPlanEngine, type PlanModel } from './llm-engine.js';
import { OllamaPlanModel } from './ollama-model.js';
import { TemplatePlanEngine } from './template-engine.js';
import type { PlanEngine } from './types.js';

type Logger = { warn: (obj: object, msg: string) => void };

const template = new TemplatePlanEngine();
let llm: LlmPlanEngine | null = null;

/** The configured model, or null when it can't be used (missing key). */
export function makePlanModel(log?: Logger): PlanModel | null {
  if (config.AI_PROVIDER === 'ollama') return new OllamaPlanModel(config.OLLAMA_URL, config.OLLAMA_MODEL, config.OLLAMA_TIMEOUT_MS);
  if (!config.ANTHROPIC_API_KEY) {
    log?.warn({}, 'AI_PROVIDER=anthropic but ANTHROPIC_API_KEY is missing; using templates');
    return null;
  }
  return new ClaudePlanModel(config.ANTHROPIC_API_KEY, config.AI_MODEL, config.AI_TIMEOUT_MS);
}

/** The engine for this request. AI only when switched on, configured, and the user is under today's cap. */
export function getPlanEngine(opts: { aiPlansToday: number; log?: Logger }): PlanEngine {
  if (config.PLAN_ENGINE !== 'llm' || opts.aiPlansToday >= config.AI_DAILY_PLAN_CAP) return template;
  if (!llm) {
    const model = makePlanModel(opts.log);
    if (!model) return template;
    llm = new LlmPlanEngine(model, opts.log);
  }
  return llm;
}
