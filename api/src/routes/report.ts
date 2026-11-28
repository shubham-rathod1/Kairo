import type { FastifyPluginAsync } from 'fastify';

import { aiConfigured } from '../ai/providers.js';
import { aiGate, quotaFor } from '../ai/quota.js';
import { accessFor } from '../billing/access.js';
import { AiReportModel } from '../report/ai-model.js';
import { buildDailyReport, DaySchema, ruleReport, type ReportModel } from '../report/daily.js';

/** Swappable so tests can run the AI path without a real model or key. */
export const reportAi: { model: ReportModel; keyed: () => boolean } = {
  model: new AiReportModel(),
  keyed: () => aiConfigured('report'),
};

export const reportRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  /**
   * Today's report. Everyone gets the rule-based facts, score and focus; during the trial and with Pro the
   * AI writes the feedback around them. Nothing is stored: the phone keeps the latest report.
   */
  app.post('/report/daily', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const d = DaySchema.parse(req.body);
    const userId = req.user.sub;
    const access = await accessFor(userId);
    let quota = await quotaFor(userId, access, 'report');
    const gate = await aiGate({ job: 'report', access, quota, keyed: reportAi.keyed() });
    const report = gate.ok ? await buildDailyReport(d, reportAi.model, userId) : ruleReport(d, gate.reason);
    if (gate.ok) quota = await quotaFor(userId, access, 'report');
    return { report, quota, tier: access.tier };
  });
};
