import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Row, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { CountRow } from '@/components/count-row';
import { FormScreen } from '@/components/form-screen';
import { EmptyRow } from '@/components/log-row';
import { Surface } from '@/components/section';
import { deleteBasket, restoreBasket, useBaskets } from '@/lib/baskets';
import { confirm } from '@/lib/confirm';
import { dayLabel, money } from '@/lib/format';
import { countLess, countMore } from '@/lib/log-entry';
import { qtyOf } from '@/lib/repeat';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { toastSaved, toastUndo } from '@/store/toast';
import { STAT_COLORS, space, useTheme } from '@/theme';

const GOLD = STAT_COLORS.wealth;

/**
 * One basket ("Goa trip", "Freelance"): its total, this month's part, and every entry in it. Add puts a new
 * entry straight into it; entries edit, count and delete like on Daily. Deleting the basket keeps its entries
 * (they stay in the budget and on Daily, just in no basket), with Undo.
 */
export default function BasketScreen() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const remove = useLogs((s) => s.remove);
  const restore = useLogs((s) => s.restore);
  const view = useBaskets().find((b) => b.basket.id === id);
  const fmt = money(currency);

  if (!view) {
    return (
      <FormScreen title="Basket Not Found" body="It was deleted, maybe on another phone. Its entries are still on Daily." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const { basket, rows, total, thisMonth, count } = view;
  const income = basket.type === 'income';

  return (
    <FormScreen
      title={basket.name}
      body={income ? 'Income basket. It groups money in; your budget is worked out the same as before.' : 'Spend basket. These spends count in your budget as usual; here you see them together.'}
      cta={income ? 'Add income' : 'Add expense'}
      canSubmit
      onSubmit={() => router.push({ pathname: '/log-money', params: { basket: basket.id } })}
      footer={
        <Button
          label="Delete basket"
          variant="danger"
          icon="delete"
          onPress={() =>
            confirm(
              `Delete ${basket.name}?`,
              count ? `Its ${count} ${count === 1 ? 'entry stays' : 'entries stay'} in your budget and on Daily, just in no basket.` : 'It has no entries.',
              'Delete',
              () => {
                router.back();
                deleteBasket(basket.id);
                toastUndo(`${basket.name} deleted`, () => restoreBasket(basket.id));
              },
            )
          }
        />
      }>
      <Stack.Screen options={{ title: income ? 'Income Basket' : 'Spend Basket' }} />
      <Row>
        <StatTile label={income ? 'Earned in all' : 'Spent in all'} value={fmt.format(total)} hint={`${count} ${count === 1 ? 'entry' : 'entries'}`} />
        <StatTile label="This month" value={fmt.format(thisMonth)} />
      </Row>
      <Surface padded={false}>
        {rows.length === 0 ? <EmptyRow icon="basket" text={`Tap ${income ? 'Add income' : 'Add expense'}, or pick ${basket.name} when you log on Wealth.`} /> : null}
        {rows.map((t, i) => (
          <CountRow
            key={t.id}
            icon={income ? 'income' : 'expense'}
            unit="time"
            tint={income ? c.success : GOLD}
            title={t.note || t.category}
            body={`${t.category} · ${dayLabel(t.day)}`}
            value={`${income ? '+' : '−'}${fmt.format(t.amount)}`}
            valueColor={income ? 'success' : 'onSurface'}
            qty={qtyOf(t)}
            divider={i > 0}
            onPress={() => router.push({ pathname: '/log-money', params: { id: t.id } })}
            onAdd={() => {
              const r = countMore('transactions', t.id);
              if (r.cleared) toastSaved(`${t.note || t.category} ×${r.qty}`, r.cleared);
            }}
            onLess={() => countLess('transactions', t.id)}
            onDelete={() => {
              remove('transactions', t.id);
              toastUndo(`${t.note || t.category} deleted`, () => restore('transactions', t.id));
            }}
          />
        ))}
      </Surface>
      {rows.length ? (
        <View>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Tap an entry to change it or take it out of this basket. Swipe left to delete it.
          </AppText>
        </View>
      ) : null}
    </FormScreen>
  );
}
