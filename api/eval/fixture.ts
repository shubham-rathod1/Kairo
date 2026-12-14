import { ChatSchema, type ChatInput } from '../src/chat/chat.js';
import { TemplatePlanEngine } from '../src/plans/template-engine.js';
import { ProfileSchema, type Plan, type Profile } from '../src/plans/types.js';

/**
 * One realistic Kairo user for the chat eval: a vegetarian nurse in Pune, mid-month, part way through
 * her day. The same data every run, so providers and prompt changes are compared like for like.
 */
export const PROFILE: Profile = ProfileSchema.parse({
  name: 'Asha Patil',
  age: 27,
  profession: 'Nurse',
  monthlyIncome: 60000,
  currency: 'INR',
  heightCm: 162,
  weightKg: 64,
  trainingLevel: 'beginner',
  diet: 'vegetarian',
  currentHabits: ['Walk 20 min'],
  wantedHabits: ['Read 10 pages', 'Sleep by 11 pm'],
  dreams: ['Run a 10k', 'Save for a home'],
});

export const planFor = (p: Profile): Promise<Plan> => new TemplatePlanEngine().generate(p);

export function todayInput(messages: ChatInput['messages']): ChatInput {
  return ChatSchema.parse({
    messages,
    today: {
      quests: [
        { id: 'q-wake', title: 'Wake up at the same time', stat: 'discipline', cadence: 'daily', done: true },
        { id: 'q-train', title: 'Training session', stat: 'strength', cadence: 'daily', done: false },
        { id: 'q-protein', title: 'Hit your protein target', stat: 'vitality', cadence: 'daily', done: false },
        { id: 'q-expense', title: 'Log every expense', stat: 'wealth', cadence: 'daily', done: true },
        { id: 'q-read', title: 'Read 10 pages', stat: 'intellect', cadence: 'daily', done: false },
        { id: 'q-cold', title: 'Cold shower', stat: 'discipline', cadence: 'daily', done: false, added: true },
      ],
      meals: { count: 2, proteinG: 31, calories: 820 },
      workoutsThisWeek: 1,
      waterGlasses: 4,
      streakDays: 6,
      level: 4,
      savedFoods: [
        { name: 'Protein shake', proteinG: 24, calories: 130 },
        { name: 'Coffee', proteinG: 3, calories: 90 },
      ],
      savedExercises: [{ name: 'Goblet squat' }, { name: 'Push-up' }],
      savedMoney: [{ type: 'expense', note: 'Rent', category: 'Rent', amount: 14000 }],
      mealsToday: [
        { name: 'Poha', times: 1, proteinG: 7, calories: 300 },
        { name: 'Dal rice and roti', times: 1, proteinG: 21, calories: 430 },
        { name: 'Coffee', times: 1, proteinG: 3, calories: 90 },
      ],
      workoutsToday: [],
      moneyToday: [{ type: 'expense', name: 'Swiggy', times: 1, amount: 340 }],
      targets: { proteinG: 90, waterGlasses: 8, trainingDaysPerWeek: 3 },
      spending: {
        month: '2026-12',
        currency: 'INR',
        income: 60000,
        saveTarget: 12000,
        dayOfMonth: 14,
        daysInMonth: 31,
        categories: [
          { name: 'Rent', total: 14000, count: 1 },
          { name: 'Food delivery', total: 4200, count: 11 },
          { name: 'Groceries', total: 3100, count: 4 },
          { name: 'Transport', total: 1650, count: 9 },
        ],
      },
      wealth: {
        leftToSpend: 37050,
        budget: 60000,
        spentThisMonth: 22950,
        billsToPay: 1900,
        freeAfterBills: 35150,
        safePerDay: 2068,
        daysLeft: 17,
        unpaidBills: [
          { name: 'Internet', amount: 800, dueDay: 20 },
          { name: 'Electricity', amount: 1100, dueDay: 25 },
        ],
        paidBills: ['Rent'],
      },
    },
  });
}
