import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { num } from '@/lib/format';
import type { ItemKind, SavedExercise, SavedFood, SavedMoney } from '@/lib/items';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { radius, space, useTheme } from '@/theme';
import { decimalInput } from '@/lib/numbers';

const str = (n: number | undefined) => (n ? String(n) : '');

const TITLES: Record<ItemKind, [string, string]> = { foods: ['New Meal', 'Saved Meal'], exercises: ['New Exercise', 'Saved Exercise'], money: ['New Money Entry', 'Saved Money Entry'] };

/**
 * Edit or delete one saved quick pick (with `key`), or add new ones (without). Adding stays on this
 * screen and clears the form, so several can go in one after another. Past logs never change.
 */
export default function MyItem() {
  const c = useTheme();
  const { kind, key, name: typed } = useLocalSearchParams<{ kind: ItemKind; key?: string; name?: string }>();
  const adding = !key;
  const saveFood = useItems((s) => s.saveFood);
  const saveExercise = useItems((s) => s.saveExercise);
  const saveMoney = useItems((s) => s.saveMoney);
  const [type, setType] = useState<SavedMoney['type']>('expense');
  const [added, setAdded] = useState<string[]>([]);
  const item = useItems((s) => (kind && key ? s[kind]?.[key] : undefined));
  const edit = useItems((s) => s.edit);
  const remove = useItems((s) => s.remove);
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const food = kind === 'foods' ? (item as SavedFood | undefined) : undefined;
  const ex = kind === 'exercises' ? (item as SavedExercise | undefined) : undefined;
  const entry = kind === 'money' ? (item as SavedMoney | undefined) : undefined;
  const [name, setName] = useState(food?.name ?? ex?.name ?? entry?.note ?? typed ?? '');
  const [a, setA] = useState(str(food?.proteinG ?? ex?.sets ?? entry?.amount));
  const [b, setB] = useState(food ? str(food.calories) : ex ? str(ex.reps) : (entry?.category ?? ''));
  const [kg, setKg] = useState(str(ex?.weightKg));

  if (!kind || (!adding && !item)) {
    return (
      <FormScreen title="Item Not Found" body="It may have been deleted." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const canSave = name.trim().length > 0 && (kind !== 'money' || (num(a) > 0 && b.trim().length > 0));
  const addOne = () => {
    const label = name.trim();
    if (kind === 'foods') saveFood({ name: label, proteinG: Math.round(num(a)), calories: Math.round(num(b)) });
    else if (kind === 'exercises') saveExercise({ name: label, sets: num(a), reps: num(b), weightKg: num(kg) });
    else saveMoney({ type, note: label, amount: num(a), category: b.trim() });
    setAdded((list) => [...list, label]);
    setName('');
    setA('');
    setB('');
    setKg('');
  };
  return (
    <FormScreen
      title={TITLES[kind][adding ? 0 : 1]}
      body={adding ? 'Saved to Quick Picks for one-tap logging. Add as many as you like, then go back.' : 'Changes apply to quick picks from now on. Past logs stay as they are.'}
      cta={adding ? 'Add' : 'Save'}
      canSubmit={canSave}
      onSubmit={() => {
        if (adding) return addOne();
        if (!key) return;
        if (kind === 'foods') edit('foods', key, { name: name.trim(), proteinG: Math.round(num(a)), calories: Math.round(num(b)) });
        else if (kind === 'exercises') edit('exercises', key, { name: name.trim(), sets: num(a), reps: num(b), weightKg: num(kg) });
        else edit('money', key, { note: name.trim(), amount: num(a), category: b.trim() });
        router.back();
      }}
      footer={
        adding ? undefined : (
        <Button
          label="Remove from Quick Picks"
          variant="danger"
          icon="delete"
          onPress={() =>
            confirm('Remove this quick pick?', 'Past logs stay.', 'Remove', () => {
              if (key) remove(kind, key);
              router.back();
            })
          }
        />
        )
      }>
      {added.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.accentSoft }}>
          <Icon name="checkCircle" size={20} color={c.accentText} />
          <AppText variant="bodySmall" style={{ flex: 1, color: c.accentText }} numberOfLines={2}>
            Added {added.length === 1 ? `“${added[0]}”` : `${added.length}: ${added.join(', ')}`}. Add another or go back.
          </AppText>
        </View>
      ) : null}
      {adding && kind === 'money' ? (
        <Segmented
          value={type}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
          onChange={setType}
        />
      ) : null}
      <TextField label={kind === 'money' ? 'Note' : kind === 'foods' ? 'Meal' : 'Exercise'} value={name} onChangeText={setName} autoFocus={adding} autoCapitalize={kind === 'exercises' ? 'words' : 'sentences'} />
      {kind === 'foods' ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <TextField label="Protein" value={a} onChangeText={(v) => setA(decimalInput(v, { comma: 'decimal', places: 1 }))} keyboardType="decimal-pad" maxLength={4} suffix="g" />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Calories" value={b} onChangeText={(v) => setB(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={5} suffix="kcal" />
          </View>
        </View>
      ) : kind === 'exercises' ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <TextField label="Sets" value={a} onChangeText={(v) => setA(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={2} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Reps" value={b} onChangeText={(v) => setB(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
          </View>
          <View style={{ flex: 1.2 }}>
            <TextField label="Weight" value={kg} onChangeText={(v) => setKg(decimalInput(v, { comma: 'decimal' }))} keyboardType="decimal-pad" maxLength={6} suffix="kg" />
          </View>
        </View>
      ) : (
        <>
          <TextField label="Amount" value={a} onChangeText={(v) => setA(decimalInput(v, { comma: 'thousands' }))} keyboardType="decimal-pad" suffix={currency} maxLength={12} />
          <TextField label="Category" value={b} onChangeText={setB} autoCapitalize="words" maxLength={30} />
        </>
      )}
    </FormScreen>
  );
}
