import { callStructured } from '../ai/structured.js';
import { DraftSchema, SYSTEM, type EstimateDraft, type EstimateModel } from './estimate.js';

/** One small structured call: the meal name in, two numbers and a portion out. */
export class AiEstimateModel implements EstimateModel {
  async draft(name: string, userId?: string): Promise<EstimateDraft | null> {
    return callStructured({ job: 'food', userId, system: SYSTEM, user: `Meal name: ${name.replace(/[<>{}`]/g, ' ')}`, schema: DraftSchema, maxTokens: 300 });
  }
}
