import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { num } from '@/lib/format';
import type { ItemKind, SavedExercise, SavedFood, SavedMoney } from '@/lib/items';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { space } from '@/theme';
import { decimalInput } from '@/lib/numbers';

const str = (n: number | undefined) => (n ? String(n) : '');

/** Edit or delete one saved item. Past logs keep what they said; only future quick picks change. */
export default function MyItem() {
  const { kind, key } = useLocalSearchParams<{ kind: ItemKind; key: string }>();
  const item = useItems((s) => (kind && key ? s[kind]?.[key] : undefined));
  const edit = useItems((s) => s.edit);
  const remove = useItems((s) => s.remove);
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const food = kind === 'foods' ? (item as SavedFood | undefined) : undefined;
  const ex = kind === 'exercises' ? (item as SavedExercise | undefined) : undefined;
  const entry = kind === 'money' ? (item as SavedMoney | undefined) : undefined;
  const [name, setName] = useState(food?.name ?? ex?.name ?? entry?.note ?? '');
  const [a, setA] = useState(str(food?.proteinG ?? ex?.sets ?? entry?.amount));
  const [b, setB] = useState(food ? str(food.calories) : ex ? str(ex.reps) : (entry?.category ?? ''));
  const [kg, setKg] = useState(str(ex?.weightKg));

  if (!item || !kind || !key) {
    return (
      <FormScreen title="Item Not Found" body="It may have been deleted." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const canSave = name.trim().length > 0 && (kind !== 'money' || (num(a) > 0 && b.trim().length > 0));
  return (
    <FormScreen
      title={kind === 'foods' ? 'Saved Meal' : kind === 'exercises' ? 'Saved Exercise' : 'Saved Entry'}
      body="Changes apply to quick picks from now on. Past logs stay as they are."
      cta="Save"
      canSubmit={canSave}
      onSubmit={() => {
        if (kind === 'foods') edit('foods', key, { name: name.trim(), proteinG: Math.round(num(a)), calories: Math.round(num(b)) });
        else if (kind === 'exercises') edit('exercises', key, { name: name.trim(), sets: num(a), reps: num(b), weightKg: num(kg) });
        else edit('money', key, { note: name.trim(), amount: num(a), category: b.trim() });
        router.back();
      }}
      footer={
        <Button
          label="Delete from My items"
          variant="danger"
          icon="delete"
          onPress={() =>
            confirm('Delete this item?', 'It leaves your quick picks. Past logs stay.', 'Delete', () => {
              remove(kind, key);
              router.back();
            })
          }
        />
      }>
      <TextField label={kind === 'money' ? 'Note' : kind === 'foods' ? 'Meal' : 'Exercise'} value={name} onChangeText={setName} autoCapitalize={kind === 'exercises' ? 'words' : 'sentences'} />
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
