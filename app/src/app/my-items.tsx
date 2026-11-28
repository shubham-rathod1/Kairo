import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ActionRow } from '@/components/action-row';
import { AppText } from '@/components/app-text';
import { Surface } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { money } from '@/lib/format';
import { rankItems, searchItems, type ItemKind, type SavedExercise, type SavedFood, type SavedMoney } from '@/lib/items';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { space, useTheme } from '@/theme';

const KINDS: { value: ItemKind; label: string }[] = [
  { value: 'foods', label: 'Meals' },
  { value: 'exercises', label: 'Exercises' },
  { value: 'money', label: 'Money' },
];

/** Everything saved from the loggers, by type: tap one to edit or delete it. From Settings and each logger's Manage. */
export default function MyItems() {
  const c = useTheme();
  const params = useLocalSearchParams<{ kind?: ItemKind }>();
  const [kind, setKind] = useState<ItemKind>(KINDS.some((k) => k.value === params.kind) ? params.kind! : 'foods');
  const [query, setQuery] = useState('');
  const [now] = useState(() => Date.now());
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const table = useItems((s) => s[kind]);
  const fmt = money(currency);

  const rows: { key: string; title: string; body: string }[] = (() => {
    if (kind === 'foods') {
      const items = Object.values(table as Record<string, SavedFood>);
      return (query ? searchItems(items, query, (f) => f.name, now) : rankItems(items, now)).map((f) => ({ key: f.key, title: f.name, body: `${f.proteinG} g protein · ${f.calories} kcal` }));
    }
    if (kind === 'exercises') {
      const items = Object.values(table as Record<string, SavedExercise>);
      return (query ? searchItems(items, query, (e) => e.name, now) : rankItems(items, now)).map((e) => ({ key: e.key, title: e.name, body: `${e.sets} × ${e.reps}${e.weightKg ? ` · ${e.weightKg} kg` : ''}` }));
    }
    const items = Object.values(table as Record<string, SavedMoney>);
    return (query ? searchItems(items, query, (m) => `${m.note} ${m.category}`, now) : rankItems(items, now)).map((m) => ({ key: m.key, title: m.note, body: `${m.type === 'income' ? 'Income' : 'Expense'} · ${fmt.format(m.amount)} · ${m.category}` }));
  })();
  const icon = kind === 'foods' ? 'fuel' : kind === 'exercises' ? 'train' : 'wallet';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.lg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <Segmented value={kind} options={KINDS} onChange={(k) => (setKind(k), setQuery(''))} />
      {Object.keys(table).length > 8 ? <TextField label="Search" value={query} onChangeText={setQuery} autoCapitalize="none" /> : null}
      {rows.length ? (
        <Surface padded={false}>
          {rows.map((r, i) => (
            <ActionRow key={r.key} icon={icon} title={r.title} body={r.body} divider={i > 0} onPress={() => router.push({ pathname: '/my-item', params: { kind, key: r.key } })} />
          ))}
        </Surface>
      ) : (
        <View style={{ paddingVertical: space.xl, gap: space.sm }}>
          <AppText variant="titleSmall">{query ? 'Nothing matches' : 'Nothing saved yet'}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {kind === 'money' ? 'Entries you log with a note show up here, so next time they are one tap.' : 'Everything you log shows up here, so next time it is one tap.'}
          </AppText>
        </View>
      )}
    </ScrollView>
  );
}
