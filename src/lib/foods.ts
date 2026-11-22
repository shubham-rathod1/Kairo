import type { Profile } from '@/lib/plan/types';

type Tag = 'vegan' | 'jain' | 'veg' | 'egg' | 'fish' | 'meat' | 'lowcarb';
export type Food = { name: string; proteinG: number; calories: number; tags: Tag[] };

/** Common portions with rough macros. Tags decide which diets can see them. */
export const FOODS: Food[] = [
  { name: 'Paneer, 100 g', proteinG: 18, calories: 265, tags: ['veg', 'jain', 'lowcarb'] },
  { name: 'Dal, 1 bowl', proteinG: 9, calories: 180, tags: ['vegan', 'veg', 'jain'] },
  { name: 'Moong sprouts, 1 cup', proteinG: 7, calories: 100, tags: ['vegan', 'veg', 'jain'] },
  { name: 'Greek yogurt / curd, 200 g', proteinG: 18, calories: 190, tags: ['veg', 'jain', 'lowcarb'] },
  { name: 'Milk, 1 glass', proteinG: 8, calories: 150, tags: ['veg', 'jain'] },
  { name: 'Soya chunks, 50 g', proteinG: 26, calories: 170, tags: ['vegan', 'veg', 'jain'] },
  { name: 'Tofu, 150 g', proteinG: 15, calories: 140, tags: ['vegan', 'veg', 'jain', 'lowcarb'] },
  { name: 'Chickpeas, 1 cup', proteinG: 15, calories: 270, tags: ['vegan', 'veg'] },
  { name: 'Peanuts, 30 g', proteinG: 7, calories: 170, tags: ['vegan', 'veg', 'jain', 'lowcarb'] },
  { name: 'Whey shake, 1 scoop', proteinG: 24, calories: 120, tags: ['veg', 'jain', 'lowcarb'] },
  { name: 'Roti, 2 pieces', proteinG: 6, calories: 240, tags: ['vegan', 'veg', 'jain'] },
  { name: 'Rice, 1 cup', proteinG: 4, calories: 205, tags: ['vegan', 'veg', 'jain'] },
  { name: 'Eggs, 3 whole', proteinG: 18, calories: 215, tags: ['egg', 'lowcarb'] },
  { name: 'Egg whites, 4', proteinG: 14, calories: 70, tags: ['egg', 'lowcarb'] },
  { name: 'Fish fillet, 150 g', proteinG: 32, calories: 200, tags: ['fish', 'lowcarb'] },
  { name: 'Chicken breast, 150 g', proteinG: 46, calories: 250, tags: ['meat', 'lowcarb'] },
  { name: 'Mutton curry, 1 bowl', proteinG: 25, calories: 350, tags: ['meat'] },
];

const ALLOWED: Record<Profile['diet'], Tag[]> = {
  any: ['vegan', 'jain', 'veg', 'egg', 'fish', 'meat'],
  halal: ['vegan', 'jain', 'veg', 'egg', 'fish', 'meat'],
  kosher: ['vegan', 'jain', 'veg', 'egg', 'fish', 'meat'],
  vegetarian: ['vegan', 'jain', 'veg'],
  eggetarian: ['vegan', 'jain', 'veg', 'egg'],
  pescatarian: ['vegan', 'jain', 'veg', 'egg', 'fish'],
  vegan: ['vegan'],
  jain: ['jain'],
  keto: ['lowcarb'],
};

export function foodsFor(diet: Profile['diet']): Food[] {
  const allowed = ALLOWED[diet];
  return FOODS.filter((f) => f.tags.some((t) => allowed.includes(t)) && (diet !== 'jain' || f.tags.includes('jain')) && (diet !== 'vegan' || f.tags.includes('vegan')));
}
