import { basketTotals, sameBasket } from '@/lib/ledger';
import { dayKey } from '@/lib/progress';
import { useLogs, visible, type Basket } from '@/store/logs';

/**
 * Baskets ("Trip", "Freelance"): user-made groups for spends or income. A basket is only a tag on entries
 * (Txn.basketId), so creating, using or deleting one never changes the budget, Left to spend, bills or the
 * spending check. Baskets sync like any logged row (kind 'baskets'), deletes included.
 */

export const BASKET_NAME_MAX = 30;

/** Make a basket, or return the one of that type with the same name. Returns its id, or null for an empty name. */
export function addBasket(name: string, type: 'expense' | 'income'): string | null {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, BASKET_NAME_MAX);
  if (!clean) return null;
  const logs = useLogs.getState();
  const known = sameBasket(visible(logs.baskets), clean, type);
  if (known) return known.id;
  return logs.add('baskets', { name: clean, type }).id;
}

/**
 * Delete a basket. Its entries stay exactly as they are (amount, day, budget, history); they just show in no
 * basket. Restoring it (Undo) brings them back in, since they still carry its id.
 */
export function deleteBasket(id: string) {
  useLogs.getState().remove('baskets', id);
}

export function restoreBasket(id: string) {
  useLogs.getState().restore('baskets', id);
}

/** Live baskets with their totals, newest first; `type` narrows to spend or income baskets. */
export function useBaskets(type?: 'expense' | 'income') {
  const baskets = useLogs((s) => s.baskets);
  const txns = useLogs((s) => s.transactions);
  const live = visible(baskets).filter((b) => !type || b.type === type);
  return basketTotals(live, visible(txns), dayKey().slice(0, 7));
}

/** Live baskets by id, for labelling entries. */
export function useBasketNames(): Record<string, Basket> {
  const baskets = useLogs((s) => s.baskets);
  const out: Record<string, Basket> = {};
  for (const b of visible(baskets)) out[b.id] = b;
  return out;
}
