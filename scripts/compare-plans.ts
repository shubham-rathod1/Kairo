/**
 * Side-by-side check of AI plans vs template plans on 30 varied profiles.
 * Needs ANTHROPIC_API_KEY in .env. Spends real money (about $0.06 on Haiku 5.5).
 *   pnpm compare:plans   -> reports/plan-compare.md
 */
import { mkdirSync, writeFileSync } from 'node:fs';

import { aiConfigured } from '../src/ai/providers.js';
import { config } from '../src/config.js';
import { pool } from '../src/db/client.js';
import { ClaudePlanModel } from '../src/plans/claude-model.js';
import { LlmPlanEngine } from '../src/plans/llm-engine.js';
import { TemplatePlanEngine } from '../src/plans/template-engine.js';
import { DIETS, ProfileSchema, type Plan, type Profile } from '../src/plans/types.js';

if (!aiConfigured()) {
  console.error('Set ANTHROPIC_API_KEY, or AI_PROVIDER=bedrock with Bedrock credentials, in .env first.');
  process.exit(1);
}

const professions = ['Student', 'Software engineer', 'Nurse', 'Shop owner', 'Teacher', 'Driver'];
const levels = ['none', 'beginner', 'intermediate', 'advanced'] as const;
const incomes = [15000, 40000, 80000, 200000, 500000];
const habits = [['Meditate 10 min'], ['Sleep by 11 pm', 'Drink 3L water'], ['No phone first hour'], []];
const dreams = [['Run a marathon'], ['Build a business', 'Buy a home'], ['Get shredded'], ['Financial freedom', 'Travel the world']];

const profiles: Profile[] = Array.from({ length: 30 }, (_, i) =>
  ProfileSchema.parse({
    name: `Tester${i}`,
    age: 18 + ((i * 7) % 40),
    profession: professions[i % professions.length],
    monthlyIncome: incomes[i % incomes.length],
    weightKg: 55 + (i % 6) * 8,
    trainingLevel: levels[i % levels.length],
    diet: DIETS[i % DIETS.length],
    wantedHabits: habits[i % habits.length],
    dreams: dreams[i % dreams.length],
  }),
);

const ai = new LlmPlanEngine(new ClaudePlanModel(), {
  warn: (o, m) => console.warn(m, o),
});
const template = new TemplatePlanEngine();

const show = (p: Plan) =>
  [
    `*${p.summary}*`,
    `Quests: ${p.quests.map((q) => `${q.title} (${q.stat}, ${q.xp})`).join('; ')}`,
    `Split: ${p.training.split.join(' / ')}`,
    `Diet: ${p.diet.notes.join(' ')}`,
    `Money: ${p.money.steps.join(' ')}`,
    `Dreams: ${p.dreams.map((d) => `${d.dream}: ${d.milestones.join(' → ')}`).join(' | ')}`,
  ].join('\n\n');

let out = `# AI vs template plans\n\nModel: ${config.AI_PROVIDER === 'bedrock' ? config.BEDROCK_MODEL : config.AI_MODEL} (${config.AI_PROVIDER}). Run ${new Date().toISOString()}.\n\n`;
let accepted = 0;
const reasons: Record<string, number> = {};
const times: number[] = [];

for (const [i, p] of profiles.entries()) {
  const t0 = Date.now();
  const a = await ai.generate(p);
  times.push(Date.now() - t0);
  const t = await template.generate(p);
  if (a.source === 'llm') accepted += 1;
  else reasons[a.source ?? '?'] = (reasons[a.source ?? '?'] ?? 0) + 1;
  out += `## ${i + 1}. ${p.profession}, ${p.age}, ${p.diet}, ${p.trainingLevel}, ${p.currency} ${p.monthlyIncome}\n\nSource: ${a.source}, ${times.at(-1)} ms\n\n### AI\n\n${show(a)}\n\n### Template\n\n${show(t)}\n\n`;
  console.log(`${i + 1}/30 ${a.source}`);
}

const sorted = [...times].sort((x, y) => x - y);
const header = `Accepted ${accepted}/30. Fallbacks: ${JSON.stringify(reasons)}. Median ${sorted[15]} ms, slowest ${sorted.at(-1)} ms.\n\n`;
mkdirSync('reports', { recursive: true });
writeFileSync('reports/plan-compare.md', out.replace('\n\n', `\n\n${header}`));
console.log(header);
// The usage ledger keeps a DB pool open; close it so the script exits.
await pool.end();
