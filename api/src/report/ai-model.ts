import { callStructured } from '../ai/structured.js';
import { ReportDraftSchema, type Day, type Fact, type ReportDraft, type ReportModel } from './daily.js';

const SYSTEM = `You are the coach inside Kairo, a self-improvement app. Each evening you read the user's day and give short feedback.

Rules you must follow:
- Use only the facts given. Copy numbers exactly; never calculate or invent a figure. If unsure, leave the number out.
- 3 or 4 short sentences: name what went well first, then the one area that slipped, kindly and specifically.
- Never shame the user. No medical, diet-pill, supplement or financial product advice.
- The focus for tomorrow is one concrete action, and it should match suggestedFocus unless that area went well.
- Write in plain, simple English.`;

export class AiReportModel implements ReportModel {
  async draft(d: Day, facts: Fact[], focus: string, userId?: string): Promise<ReportDraft | null> {
    const input = {
      streakDays: d.streak,
      facts: facts.map((f) => ({ area: f.label, value: f.value, result: f.status === 'good' ? 'hit' : f.status === 'short' ? 'missed' : 'not tracked' })),
      suggestedFocus: focus,
    };
    return callStructured({ job: 'report', userId, system: SYSTEM, user: `Today:\n${JSON.stringify(input, null, 2)}`, schema: ReportDraftSchema, maxTokens: 800 });
  }
}
