import { config } from '../config.js';
import { TemplatePlanEngine } from './template-engine.js';
import type { PlanEngine } from './types.js';

export function getPlanEngine(): PlanEngine {
  switch (config.PLAN_ENGINE) {
    case 'llm':
      // TODO: LlmPlanEngine using a cheap model, validating its JSON against Plan, falling back to template.
      throw new Error('PLAN_ENGINE=llm is not wired yet; use template');
    default:
      return new TemplatePlanEngine();
  }
}
