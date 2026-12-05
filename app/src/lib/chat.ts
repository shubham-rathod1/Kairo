import { api } from '@/lib/api';
import { billFor } from '@/lib/bill-actions';
import { FOODS } from '@/lib/foods';
import { itemKey } from '@/lib/items';
import { categoryTotals } from '@/lib/ledger';
import { dayKey, levelFromXp, weekKey } from '@/lib/progress';
import { periodKey, shownQuests, streak, useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { qtyOf } from '@/lib/repeat';
import { useLogs, visible, type Txn } from '@/store/logs';
import { GLASS_ML, useWater } from '@/store/water';

/** Mirror of kairo-api/src/chat/chat.ts. */
export const MSG_MAX_CHARS = 300;
export const HISTORY_MAX = 10;

type Stat = 'strength' | 'discipline' | 'vitality' | 'wealth' | 'intellect' | 'charisma';
export type ChatAction =
  | { type: 'add_quest'; title: string; stat: Stat; cadence: 'daily' | 'weekly'; scope: 'today' | 'always' }
  | { type: 'tick_quest'; questId: string; title: string }
  | { type: 'untick_quest'; questId: string; title: string }
  | { type: 'remove_quest'; questId: string; title: string; scope: 'today' | 'always' }
  | { type: 'update_quest'; questId: string; from: string; title: string; scope: 'today' | 'always' }
  | { type: 'log_water'; mode: 'add' | 'remove' | 'set'; glasses: number }
  | { type: 'log_meal'; name: string; proteinG: number | null; calories: number | null }
  | { type: 'log_money'; kind: 'expense' | 'income'; amount: number; category: string; note: string | null }
  | { type: 'save_food'; name: string; proteinG: number | null; calories: number | null }
  | { type: 'save_exercise'; name: string; sets: number | null; reps: number | null; weightKg: number | null };

export type ChatReply =
  | { status: 'answer'; text: string; actions: ChatAction[] }
  | { status: 'refused'; text: string; reason: string }
  | { status: 'support' }
  | { status: 'unavailable'; reason: string };

export type ChatQuota = { limit: number; used: number; remaining: number };
export type Turn = { role: 'user' | 'assistant'; text: string };
export type Spending = { month: string; currency: string; income: number; saveTarget: number; txns: Txn[] };

/** What the phone knows about today. Only totals and titles leave the phone, never notes. */
export function todaySnapshot(spending?: Spending) {
  const g = useGame.getState();
  const logs = useLogs.getState();
  const items = useItems.getState();
  const day = dayKey();
  const meals = visible(logs.meals).filter((m) => m.day === day);
  const week = visible(logs.workouts).filter((w) => weekKey(new Date(w.at)) === weekKey());
  const now = new Date();
  return {
    quests: shownQuests(g)
      .slice(0, 40)
      .map((q) => ({ id: q.id, title: q.title.slice(0, 80), stat: q.stat, cadence: q.cadence, done: (g.done[periodKey(q)] ?? []).includes(q.id), added: !/^q\d+$/.test(q.id) })),
    // "Coffee ×2" is one row but two servings.
    meals: { count: meals.reduce((n, m) => n + qtyOf(m), 0), proteinG: Math.round(meals.reduce((n, m) => n + m.proteinG, 0)), calories: Math.round(meals.reduce((n, m) => n + m.calories, 0)) },
    workoutsThisWeek: week.length,
    waterGlasses: useWater.getState().days[day] ?? 0,
    streakDays: streak(g.activeDays),
    level: levelFromXp(g.totalXp).level,
    savedFoods: Object.values(items.foods)
      .slice(0, 30)
      .map((f) => ({ name: f.name.slice(0, 60), proteinG: f.proteinG, calories: f.calories })),
    savedExercises: Object.values(items.exercises)
      .slice(0, 30)
      .map((e) => ({ name: e.name.slice(0, 60) })),
    // Only what names the entry (note, category) and its amount, so "log my rent" finds it.
    savedMoney: Object.values(items.money)
      .slice(0, 30)
      .map((m) => ({ type: m.type, note: m.note.slice(0, 60), category: m.category.slice(0, 30), amount: m.amount })),
    spending: spending
      ? {
          month: spending.month,
          currency: spending.currency,
          income: spending.income,
          saveTarget: spending.saveTarget,
          dayOfMonth: now.getDate(),
          daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
          categories: categoryTotals(spending.txns).slice(0, 20),
        }
      : undefined,
  };
}

export function sendChat(history: Turn[], spending?: Spending) {
  return api<{ reply: ChatReply; quota: ChatQuota; tier: 'trial' | 'pro' | 'free' }>('/v1/chat', {
    method: 'POST',
    json: { messages: history.slice(-HISTORY_MAX).map((t) => ({ role: t.role, text: t.text.slice(0, 600) })), today: todaySnapshot(spending) },
  });
}

/* ---------- applying actions, with one-tap undo ---------- */

const GAME_KEYS = ['totalXp', 'statXp', 'done', 'ticks', 'activeDays', 'levelSeen', 'pendingLevelUp', 'extraQuests', 'removed', 'questEdits', 'periodEdits', 'quests'] as const;

export type Applied = { labels: string[]; undo: (() => void) | null };

/** Nutrition the model may not give: the user's saved food, then the built-in list, else unknown (0). */
function nutrition(name: string, proteinG: number | null, calories: number | null) {
  const saved = useItems.getState().foods[itemKey(name)];
  const known = saved ?? FOODS.find((f) => f.name.toLowerCase() === name.toLowerCase());
  return { proteinG: proteinG ?? known?.proteinG ?? 0, calories: calories ?? known?.calories ?? 0, guessed: proteinG === null && calories === null && !known };
}

/**
 * Apply the server's checked actions to this phone's own data. Each one goes through the same store
 * call the screens use. Undo puts quests and XP back as they were and removes what was logged or saved,
 * as long as nothing else changed the quests in between.
 */
export function applyActions(actions: ChatAction[]): Applied {
  if (!actions.length) return { labels: [], undo: null };
  const game = useGame.getState();
  const before = Object.fromEntries(GAME_KEYS.map((k) => [k, game[k]]));
  const addedLogs: { kind: 'meals' | 'transactions'; id: string }[] = [];
  const itemsBefore = useItems.getState();
  const addedItems: { kind: 'foods' | 'exercises'; key: string }[] = [];
  const labels: string[] = [];
  const waterDay = dayKey();
  const waterBefore = useWater.getState().days[waterDay] ?? 0;
  let waterChanged = false;

  for (const a of actions) {
    const g = useGame.getState();
    const quest = 'questId' in a ? shownQuests(g).find((q) => q.id === a.questId) : undefined;
    switch (a.type) {
      case 'add_quest': {
        const res = g.createQuest({ title: a.title, stat: a.stat, cadence: a.cadence, xp: 10 }, a.scope === 'today' ? 'period' : 'always');
        labels.push(res === 'ok' ? `Added quest “${a.title}”${a.scope === 'today' ? ' for today' : ''}` : res === 'full' ? 'Your quest list is full, so I did not add it' : `“${a.title}” is already on your list`);
        break;
      }
      case 'tick_quest':
      case 'untick_quest': {
        if (!quest) break;
        const isDone = (g.done[periodKey(quest)] ?? []).includes(quest.id);
        if (isDone !== (a.type === 'untick_quest')) break;
        g.toggleQuest(quest.id);
        labels.push(`${a.type === 'tick_quest' ? 'Ticked' : 'Unticked'} “${quest.title}”`);
        break;
      }
      case 'remove_quest': {
        if (!quest) break;
        g.hideQuest(quest.id, a.scope === 'today' ? 'period' : 'always');
        labels.push(`Cleared “${quest.title}”${a.scope === 'today' ? ' for today' : ''}`);
        break;
      }
      case 'update_quest': {
        if (!quest) break;
        g.renameQuest(quest.id, a.title, a.scope === 'today' ? 'period' : 'always');
        labels.push(`Renamed “${quest.title}” to “${a.title}”${a.scope === 'today' ? ' for today' : ''}`);
        break;
      }
      case 'log_water': {
        const w = useWater.getState();
        const now = w.days[waterDay] ?? 0;
        const next = a.mode === 'set' ? a.glasses : a.mode === 'remove' ? now - a.glasses : now + a.glasses;
        w.setToday(next);
        const after = useWater.getState().days[waterDay] ?? 0;
        if (after === now) break;
        waterChanged = true;
        labels.push(`Water today: ${after} glass${after === 1 ? '' : 'es'} (${after * GLASS_ML} ml)`);
        break;
      }
      case 'log_meal': {
        const n = nutrition(a.name, a.proteinG, a.calories);
        const row = useLogs.getState().add('meals', { name: a.name, proteinG: n.proteinG, calories: n.calories });
        addedLogs.push({ kind: 'meals', id: row.id });
        labels.push(n.guessed ? `Logged “${a.name}” (add protein and calories in Fuel)` : `Logged “${a.name}”: ${n.proteinG} g protein, ${n.calories} kcal`);
        break;
      }
      case 'log_money': {
        // "Paid rent" ticks the Rent bill (same expense, marked as that bill's payment) instead of counting twice.
        const bill = a.kind === 'expense' ? billFor(a.note ?? undefined, a.category, a.amount) : null;
        const row = useLogs.getState().add('transactions', { type: a.kind, amount: a.amount, category: a.category, ...(a.note ? { note: a.note } : {}), ...(bill ? { billId: bill.billId, billMonth: bill.billMonth } : {}) });
        addedLogs.push({ kind: 'transactions', id: row.id });
        labels.push(bill ? `Marked ${bill.name} paid: ${a.amount}` : `Logged ${a.kind === 'income' ? 'income' : 'expense'}: ${a.amount} (${a.category})`);
        break;
      }
      case 'save_food': {
        const key = itemKey(a.name);
        const n = nutrition(a.name, a.proteinG, a.calories);
        if (!itemsBefore.foods[key]) addedItems.push({ kind: 'foods', key });
        useItems.getState().saveFood({ name: a.name, proteinG: n.proteinG, calories: n.calories }, { keepValues: true });
        labels.push(`Saved “${a.name}” to your foods`);
        break;
      }
      case 'save_exercise': {
        const key = itemKey(a.name);
        if (!itemsBefore.exercises[key]) addedItems.push({ kind: 'exercises', key });
        useItems.getState().saveExercise({ name: a.name, sets: a.sets ?? 3, reps: a.reps ?? 10, weightKg: a.weightKg ?? 0 });
        labels.push(`Saved “${a.name}” to your exercises`);
        break;
      }
    }
  }
  if (!labels.length) return { labels: [], undo: null };
  const after = useGame.getState().progressUpdatedAt;
  const gameChanged = actions.some((a) => a.type.endsWith('quest'));

  const undo = () => {
    // Quests and XP go back only if nothing else touched them since; logs and saved items always can.
    if (gameChanged && useGame.getState().progressUpdatedAt === after) useGame.setState({ ...before, progressUpdatedAt: Date.now(), progressDirty: true });
    for (const l of addedLogs) useLogs.getState().remove(l.kind, l.id);
    for (const i of addedItems) useItems.getState().remove(i.kind, i.key);
    if (waterChanged) useWater.getState().setToday(waterBefore);
  };
  return { labels, undo };
}
