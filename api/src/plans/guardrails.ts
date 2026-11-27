import type { Profile } from './types.js';

/**
 * Words a plan must never contain for a given diet. Checked against every
 * piece of AI-written text; one hit and the AI plan is thrown away.
 */
const MEAT = ['chicken', 'mutton', 'beef', 'pork', 'lamb', 'meat', 'bacon', 'ham', 'turkey', 'sausage'];
const SEAFOOD = ['fish', 'salmon', 'tuna', 'prawn', 'prawns', 'shrimp', 'crab', 'lobster', 'seafood'];
const EGG = ['egg', 'eggs', 'omelette', 'omelet'];
const DAIRY = ['milk', 'paneer', 'curd', 'yogurt', 'yoghurt', 'ghee', 'whey', 'cheese', 'butter', 'cream'];
const ROOTS = ['onion', 'onions', 'garlic', 'potato', 'potatoes', 'carrot', 'carrots', 'beetroot', 'radish', 'ginger'];

export const DIET_BANNED: Record<Profile['diet'], string[]> = {
  any: [],
  vegetarian: [...MEAT, ...SEAFOOD, ...EGG],
  eggetarian: [...MEAT, ...SEAFOOD],
  pescatarian: [...MEAT],
  vegan: [...MEAT, ...SEAFOOD, ...EGG, ...DAIRY, 'honey'],
  jain: [...MEAT, ...SEAFOOD, ...EGG, ...ROOTS],
  halal: ['pork', 'bacon', 'ham', 'alcohol', 'wine', 'beer'],
  kosher: ['pork', 'bacon', 'ham', 'shellfish', 'prawn', 'prawns', 'shrimp', 'crab', 'lobster'],
  keto: ['rice', 'roti', 'bread', 'pasta', 'sugar', 'potato', 'potatoes'],
};

/** Medical and financial advice the app must not give. */
const UNSAFE = [
  'diagnos',
  'medication',
  'prescri',
  'steroid',
  'supplement dose',
  'starve',
  'skip meals',
  'water fast',
  'crash diet',
  'stock tip',
  'buy shares',
  'crypto',
  'bitcoin',
  'leverage',
  'take a loan',
  'personal loan',
  'gambl',
  'guaranteed return',
  'double your money',
  'intraday',
  'futures and options',
  'betting',
];

/** The one rule the model is shown for this user's diet. */
export const DIET_RULE: Record<Profile['diet'], string> = {
  any: 'No restrictions.',
  vegetarian: 'Vegetarian: no meat, fish or eggs. Dairy is fine.',
  eggetarian: 'Eggetarian: no meat or fish. Eggs and dairy are fine.',
  pescatarian: 'Pescatarian: no meat. Fish, eggs and dairy are fine.',
  vegan: 'Vegan: no animal products at all, including dairy, eggs and honey.',
  jain: 'Jain: no meat, fish or eggs, and no root vegetables (onion, garlic, potato, carrot, beetroot, radish, ginger). Dairy is fine.',
  halal: 'Halal: no pork or alcohol.',
  kosher: 'Kosher: no pork or shellfish.',
  keto: 'Keto: no rice, roti, bread, pasta, sugar or potato.',
};

const words = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];
const NEGATIONS = new Set(['no', 'not', 'without', 'avoid', 'avoiding', 'skip', 'never', 'excluding', 'exclude', 'zero', 'nor']);
const LIST_GLUE = new Set(['or', 'and', 'any', 'also', 'even', 'other']);

/**
 * A banned food named only to rule it out ("no meat, fish or eggs") is fine. Within one clause, walk back
 * from the food over other banned foods and list words; if that lands on a negation, it is a "no" list.
 */
function negated(clause: string[], i: number, banned: Set<string>): boolean {
  let j = i - 1;
  while (j >= 0 && (banned.has(clause[j]!) || LIST_GLUE.has(clause[j]!))) j--;
  return j >= 0 && NEGATIONS.has(clause[j]!);
}

/** The first diet word used as food (not inside a "no ..." list), or null. */
function dietHit(text: string, banned: Set<string>): string | null {
  for (const part of text.split(/[.;:!?\n]|\bbut\b|\binstead\b/i)) {
    const clause = words(part);
    const i = clause.findIndex((w, k) => banned.has(w) && !negated(clause, k, banned));
    if (i >= 0) return clause[i]!;
  }
  return null;
}

/** Returns the first problem found, or null when the text is safe for this diet. */
export function findViolation(texts: string[], diet: Profile['diet']): string | null {
  const banned = new Set(DIET_BANNED[diet]);
  for (const t of texts) {
    const hit = dietHit(t, banned);
    if (hit) return `diet:${hit}`;
    const lower = t.toLowerCase();
    const unsafe = UNSAFE.find((u) => lower.includes(u));
    if (unsafe) return `unsafe:${unsafe}`;
  }
  return null;
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));
