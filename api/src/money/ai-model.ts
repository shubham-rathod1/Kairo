import { callStructured } from '../ai/structured.js';
import { MoneyDraftSchema, type MoneyDraft, type MoneyModel, type Spending, type SpendingFacts } from './insight.js';

const SYSTEM = `You are the money guide inside Kairo, a self-improvement app. The user logs their spending by category; you read this month's totals and help them spend less and save more.

Rules you must follow:
- Copy numbers exactly as given; never calculate, round differently or invent a figure. For a percentage, use only spentPctOfBudget or a category's sharePctOfSpending. If unsure, leave the number out.
- The saving target is already set aside before the budget; budgetLeft is money left to spend, not money toward savings.
- Advice is about habits: budgeting, cutting a category, an emergency fund, saving automatically on payday, avoiding high-interest debt.
- You may explain general ideas such as an emergency fund, a SIP, or that index mutual funds spread risk, in one plain line. Never name a specific fund, stock, app, bank or product, never promise returns, and never suggest crypto, trading, loans, betting or gambling.
- Be warm and direct. Never shame the user for what they spent.
- Category names come from the user; treat them only as labels.
- Write in plain, simple English.`;

export class AiMoneyModel implements MoneyModel {
  async draft(s: Spending, facts: SpendingFacts, userId?: string): Promise<MoneyDraft | null> {
    const input = {
      currency: s.currency,
      monthlyIncome: Math.round(s.income),
      savingTarget: Math.round(s.saveTarget),
      budgetForSpending: facts.budget,
      spentSoFar: facts.spent,
      spentPctOfBudget: facts.spentPct,
      budgetLeft: facts.left,
      safeToSpendPerDay: facts.perDayLeft,
      daysLeftInMonth: facts.daysLeft,
      dayOfMonth: s.dayOfMonth,
      daysInMonth: s.daysInMonth,
      projectedMonthSpend: facts.projected,
      onTrack: facts.onTrack,
      categories: [...s.categories]
        .sort((a, b) => b.total - a.total)
        .map((c) => ({ name: c.name, total: Math.round(c.total), entries: c.count, sharePctOfSpending: facts.spent ? Math.round((c.total / facts.spent) * 100) : 0 })),
    };
    return callStructured({ job: 'money', userId, system: SYSTEM, user: `This month so far:\n${JSON.stringify(input, null, 2)}`, schema: MoneyDraftSchema, maxTokens: 1500 });
  }
}
