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

const words = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** Returns the first problem found, or null when the text is safe for this diet. */
export function findViolation(texts: string[], diet: Profile['diet']): string | null {
  const banned = new Set(DIET_BANNED[diet]);
  for (const t of texts) {
    const hit = words(t).find((w) => banned.has(w));
    if (hit) return `diet:${hit}`;
    const lower = t.toLowerCase();
    const unsafe = UNSAFE.find((u) => lower.includes(u));
    if (unsafe) return `unsafe:${unsafe}`;
  }
  return null;
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));
