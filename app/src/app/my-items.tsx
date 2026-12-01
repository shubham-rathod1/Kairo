import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionRow } from '@/components/action-row';
import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { Segmented } from '@/components/segmented';
import { SortableList } from '@/components/sortable-list';
import { TextField } from '@/components/text-field';
import { money } from '@/lib/format';
import { orderItems, searchItems, type ItemKind, type SavedExercise, type SavedFood, type SavedMoney } from '@/lib/items';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { radius, space, useTheme } from '@/theme';

const KINDS: { value: ItemKind; label: string }[] = [
  { value: 'foods', label: 'Meals' },
  { value: 'exercises', label: 'Exercises' },
  { value: 'money', label: 'Money' },
];
const NOUN: Record<ItemKind, string> = { foods: 'meal', exercises: 'exercise', money: 'money entry' };

type Row = { key: string; title: string; body: string };

/**
 * Quick Picks: the meals, exercises and money entries saved for one-tap logging, by type. Search forgives
 * typos; drag the grip to arrange them (the loggers show them in this order); + adds one to the open tab.
 * From Settings and each logger's Manage.
 */
export default function QuickPicksScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ kind?: ItemKind }>();
  const [kind, setKind] = useState<ItemKind>(KINDS.some((k) => k.value === params.kind) ? params.kind! : 'foods');
  const [query, setQuery] = useState('');
  const [now] = useState(() => Date.now());
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const table = useItems((s) => s[kind]);
  const reorder = useItems((s) => s.reorder);
  const fmt = money(currency);
  const searching = query.trim().length > 0;

  const rows: Row[] = (() => {
    if (kind === 'foods') {
      const items = Object.values(table as Record<string, SavedFood>);
      return (searching ? searchItems(items, query, (f) => f.name, now) : orderItems(items, now)).map((f) => ({ key: f.key, title: f.name, body: `${f.proteinG} g protein · ${f.calories} kcal` }));
    }
    if (kind === 'exercises') {
      const items = Object.values(table as Record<string, SavedExercise>);
      return (searching ? searchItems(items, query, (e) => e.name, now) : orderItems(items, now)).map((e) => ({ key: e.key, title: e.name, body: `${e.sets} × ${e.reps}${e.weightKg ? ` · ${e.weightKg} kg` : ''}` }));
    }
    const items = Object.values(table as Record<string, SavedMoney>);
    return (searching ? searchItems(items, query, (m) => `${m.note} ${m.category}`, now) : orderItems(items, now)).map((m) => ({ key: m.key, title: m.note, body: `${m.type === 'income' ? 'Income' : 'Expense'} · ${fmt.format(m.amount)} · ${m.category}` }));
  })();
  const icon = kind === 'foods' ? 'fuel' : kind === 'exercises' ? 'train' : 'wallet';
  const open = (key: string) => router.push({ pathname: '/my-item', params: { kind, key } });
  const card = (r: Row, handle: React.ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceContainer, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: c.hairline, overflow: 'hidden', paddingLeft: handle ? space.xs : 0 }}>
      {handle}
      <View style={{ flex: 1 }}>
        <ActionRow icon={icon} title={r.title} body={r.body} onPress={() => open(r.key)} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + 120, gap: space.lg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Segmented value={kind} options={KINDS} onChange={(k) => (setKind(k), setQuery(''))} />
        <TextField label="Search" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} placeholder={kind === 'money' ? 'e.g. rent, groceries' : kind === 'foods' ? 'e.g. paneer, oats' : 'e.g. squat, push-ups'} returnKeyType="search" />
        {rows.length ? (
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ paddingHorizontal: space.xs, marginBottom: -space.sm }}>
            {searching ? `${rows.length} matching` : `${rows.length} saved${rows.length > 1 ? ' · drag the grip to reorder' : ''}`}
          </AppText>
        ) : null}
        {rows.length ? (
          searching ? (
            <View style={{ gap: space.sm }}>
              {rows.map((r) => (
                <View key={r.key}>{card(r, null)}</View>
              ))}
            </View>
          ) : (
            <SortableList items={rows} keyOf={(r) => r.key} onReorder={(keys) => reorder(kind, keys)} renderItem={card} enabled={rows.length > 1} />
          )
        ) : (
          <View style={{ paddingVertical: space.xl, gap: space.sm }}>
            <AppText variant="titleSmall">{searching ? 'Nothing matches' : 'Nothing saved yet'}</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {searching ? `Try fewer letters, or add “${query.trim()}” with the + button.` : `Tap + to add a ${NOUN[kind]}, or log one and it shows up here for one-tap logging.`}
            </AppText>
          </View>
        )}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add a ${NOUN[kind]}`}
        onPress={() => router.push({ pathname: '/my-item', params: { kind, name: searching && !rows.length ? query.trim() : undefined } })}
        style={({ pressed }) => ({
          position: 'absolute',
          right: space.xl,
          bottom: insets.bottom + space.xl,
          width: 60,
          height: 60,
          borderRadius: 30,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.primary,
          opacity: pressed ? 0.85 : 1,
          boxShadow: '0 8px 20px rgba(0,0,0,0.22)',
        })}>
        <Icon name="add" size={28} color={c.onPrimary} />
      </Pressable>
    </View>
  );
}
