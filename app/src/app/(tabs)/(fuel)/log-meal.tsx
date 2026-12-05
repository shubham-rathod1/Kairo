import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { QuickPicks } from '@/components/quick-picks';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { estimateMeal, itemTotals, nextTimes, type EstimateItem } from '@/lib/estimate';
import { leaveLogger } from '@/lib/nav';
import { foodsFor } from '@/lib/foods';
import { foodChanged, itemKey, orderItems, searchItems } from '@/lib/items';
import { num } from '@/lib/format';
import { dayKey } from '@/lib/progress';
import { isProteinQuest } from '@/lib/quests';
import { qtyOf, repeatMeal } from '@/lib/repeat';
import { QtyStepper } from '@/components/qty-stepper';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { addAnother, useLogs, visible } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { radius, space, useTheme } from '@/theme';
import { decimalInput } from '@/lib/numbers';

export default function LogMeal() {
  const c = useTheme();
  const diet = useGame((s) => s.profile?.diet ?? 'any');
  const target = useGame((s) => s.plan?.diet.dailyProteinG ?? null);
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const update = useLogs((s) => s.update);
  const remove = useLogs((s) => s.remove);
  // With an id this screen edits that meal; without one it logs a new one.
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const existing = useLogs((s) => (id ? s.meals[id] : undefined));
  const editing = !!existing && !existing.deleted;
  const [name, setName] = useState(existing?.name ?? '');
  // Protein and calories on this form are for one serving; the row stores totals (see lib/repeat).
  const [protein, setProtein] = useState(existing ? String(Math.round((existing.proteinG / qtyOf(existing)) * 10) / 10) : '');
  const [calories, setCalories] = useState(existing ? String(Math.round(existing.calories / qtyOf(existing))) : '');
  // Servings: a second coffee is "Coffee ×2", one row, not two.
  const [qty, setQty] = useState(existing ? qtyOf(existing) : 1);
  const saved = useItems((s) => s.foods);
  const saveFood = useItems((s) => s.saveFood);
  const [picked, setPicked] = useState<string | null>(null);
  const [updateSaved, setUpdateSaved] = useState(false);
  // Meals logged on this visit with "Save and add another", so several go in one after another.
  const [loggedNow, setLoggedNow] = useState<string[]>([]);
  // The sparkle: protein and calories estimated from the name. `note` says it is an estimate, or why not.
  const [estimating, setEstimating] = useState(false);
  const nameRef = useRef(name);
  useEffect(() => {
    nameRef.current = name;
  }, [name]);
  const [note, setNote] = useState<string | null>(null);
  // Several foods in one meal: each with Kairo's portion; a guessed one can be changed (×2, ×3, half).
  const [items, setItems] = useState<EstimateItem[]>([]);
  const [times, setTimes] = useState<number[]>([]);
  const canEstimate = name.trim().length >= 2 && !estimating;
  const estimate = async () => {
    if (!canEstimate) return;
    setEstimating(true);
    const asked = name;
    const r = await estimateMeal(asked);
    setEstimating(false);
    // The name changed while it was thinking: these numbers belong to the old one.
    if (nameRef.current !== asked) return;
    if (!r.ok) return setNote(r.message);
    setProtein(String(r.estimate.proteinG));
    setCalories(String(r.estimate.calories));
    const parts = r.estimate.items ?? [];
    // Chips only when they say something: several foods, or one whose amount Kairo had to guess.
    const show = parts.length > 1 || parts.some((p) => p.guessed);
    setItems(show ? parts : []);
    setTimes(parts.map(() => 1));
    setNote(show ? null : `Estimate for ${r.estimate.portion}. Change it if yours was different.`);
  };
  const bump = (i: number) => {
    const next = times.map((t, j) => (j === i ? nextTimes(t) : t));
    setTimes(next);
    const t = itemTotals(items, next);
    setProtein(String(Math.round(t.proteinG)));
    setCalories(String(Math.round(t.calories)));
  };
  const guessed = items.filter((it) => it.guessed);

  // My foods first (recent and most used), then the built-in portions for this diet. Typing a name searches both.
  const [now] = useState(() => Date.now());
  const options = useMemo(() => {
    const mine = orderItems(Object.values(saved), now);
    const builtIn = foodsFor(diet)
      .filter((f) => !saved[itemKey(f.name)])
      .map((f) => ({ key: itemKey(f.name), name: f.name, calories: f.calories, proteinG: f.proteinG, uses: 0, lastUsed: 0 }));
    const all = [...mine, ...builtIn];
    const query = picked ? '' : name;
    return (query.trim() ? searchItems(all, query, (f) => f.name, now) : all).slice(0, 24);
  }, [saved, diet, name, picked, now]);
  const savedFood = saved[itemKey(name)];
  const changedSaved = foodChanged(savedFood, Math.round(num(calories)), Math.round(num(protein)));
  // The same meal already logged today: saving adds these servings to it.
  const todayMeals = useLogs((s) => s.meals);
  const sameToday = !editing && name.trim() ? repeatMeal(visible(todayMeals), { name, proteinG: Math.round(num(protein)), calories: Math.round(num(calories)) }, dayKey()) : undefined;

  const logMeal = (data: { name: string; proteinG: number; calories: number; qty?: number }, stay = false) => {
    // The same meal again today (a second coffee) counts on the first row: "Coffee ×2", not two rows.
    const servings = Math.max(1, data.qty ?? 1);
    const totals = { name: data.name, proteinG: Math.round(data.proteinG * servings), calories: Math.round(data.calories * servings), ...(servings > 1 || editing ? { qty: servings } : {}) };
    let times = servings;
    if (editing) update('meals', existing.id, totals);
    else {
      const again = repeatMeal(visible(useLogs.getState().meals), data, dayKey());
      if (again) times = addAnother('meals', again.id, servings);
      else add('meals', totals);
    }
    // New meals join My meals; a known one counts a use and keeps its saved numbers unless the user asked to update them.
    const known = saved[itemKey(data.name)];
    const one = { name: data.name, proteinG: data.proteinG, calories: data.calories };
    if (!editing || updateSaved) saveFood(one, { keepValues: !!known && foodChanged(known, one.calories, one.proteinG) && !updateSaved });
    const today = visible(useLogs.getState().meals).filter((m) => m.day === dayKey());
    const cleared = target && today.reduce((n, m) => n + m.proteinG, 0) >= target ? autoComplete(isProteinQuest) : null;
    toastSaved(editing ? 'Meal updated' : times > 1 ? `${data.name} ×${times} today` : 'Meal saved', cleared);
    if (stay) {
      setLoggedNow((l) => [...l, data.name]);
      setName('');
      setProtein('');
      setCalories('');
      setQty(1);
      setPicked(null);
      setUpdateSaved(false);
      setNote(null);
      setItems([]);
      return;
    }
    leaveLogger(from);
  };
  const formData = () => ({ name: name.trim(), proteinG: Math.round(num(protein)), calories: Math.round(num(calories)), qty });

  if (id && !editing) {
    return (
      <FormScreen title="Meal Not Found" body="It was deleted, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={editing ? 'Edit Meal' : 'What did you eat?'}
      body={editing ? "Today's protein and calories use the new numbers as soon as you save." : 'Tap a meal you had before, or type a new one. New meals are saved for next time.'}
      cta={editing ? 'Save changes' : loggedNow.length && !name.trim() ? 'Done' : 'Save meal'}
      canSubmit={name.trim().length > 0 || loggedNow.length > 0}
      missing="Pick a meal or type its name"
      footer={
        editing ? (
          <Button
            label="Delete this meal"
            variant="danger"
            icon="delete"
            onPress={() =>
              confirm('Delete this meal?', `${existing.name} · ${existing.proteinG} g protein. It is removed from this phone and your other devices.`, 'Delete', () => {
                router.back();
                remove('meals', existing.id);
              })
            }
          />
        ) : (
          <Button label="Save and add another" variant="tonal" icon="add" disabled={!name.trim()} onPress={() => logMeal(formData(), true)} />
        )
      }
      onSubmit={() => (name.trim() ? logMeal(formData()) : leaveLogger(from))}>
      {editing ? <Stack.Screen options={{ title: 'Edit Meal' }} /> : null}
      {loggedNow.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.accentSoft }}>
          <Icon name="checkCircle" size={20} color={c.accentText} />
          <AppText variant="bodySmall" style={{ flex: 1, color: c.accentText }} numberOfLines={2}>
            Logged {loggedNow.length === 1 ? `“${loggedNow[0]}”` : `${loggedNow.length} meals: ${loggedNow.join(', ')}`}. Add the next one, or tap Done.
          </AppText>
        </View>
      ) : null}
      <QuickPicks
        title={Object.keys(saved).length ? 'My meals' : 'Suggestions'}
        manage="foods"
        picks={options.map((f) => ({ key: f.key, label: f.name }))}
        selected={picked ? [picked] : []}
        onPick={(key) => {
          const f = options.find((o) => o.key === key);
          if (!f) return;
          setPicked(key);
          setUpdateSaved(false);
          setNote(null);
          setItems([]);
          setName(f.name);
          setProtein(String(f.proteinG));
          setCalories(String(f.calories));
        }}
        onRepeat={
          editing
            ? undefined
            : (key) => {
                const f = options.find((o) => o.key === key);
                if (f) logMeal({ name: f.name, proteinG: f.proteinG, calories: f.calories });
              }
        }
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Meal"
            value={name}
            onChangeText={(v) => {
              setName(v);
              setPicked(null);
              setNote(null);
              setItems([]);
            }}
            placeholder="Search or type a new meal"
            autoCapitalize="sentences"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Estimate protein and calories"
          accessibilityState={{ disabled: !canEstimate, busy: estimating }}
          disabled={!canEstimate}
          onPress={() => void estimate()}
          android_ripple={{ color: c.ripple, borderless: true }}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: name.trim().length >= 2 ? 1 : 0.4,
            backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : c.surfaceContainer,
          })}>
          {estimating ? <ActivityIndicator color={c.primary} /> : <Icon name="spark" size={22} color={c.primary} />}
        </Pressable>
      </View>
      {editing || picked ? null : (
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: -space.sm }}>
          <Icon name="info" size={16} color={c.onSurfaceVariant} />
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
            Add amounts for a better estimate, like 2 eggs, 1 cup rice or 150 g chicken.
          </AppText>
        </View>
      )}
      {items.length ? (
        <View style={{ gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.surfaceContainer }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="spark" size={14} color={c.accentText} />
            <AppText variant="labelSmall" style={{ color: c.accentText, letterSpacing: 0.6 }}>
              Estimated by Kairo from usual portions
            </AppText>
          </View>
          {items.map((it, i) => (
            <View key={`${it.name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <AppText variant="bodySmall" style={{ flex: 1 }} numberOfLines={1}>
                {it.name}
              </AppText>
              {it.guessed ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Kairo guessed ${it.portion} of ${it.name}. Change amount`}
                  onPress={() => bump(i)}
                  hitSlop={6}
                  style={({ pressed }) => ({ height: 28, paddingHorizontal: space.sm, borderRadius: radius.full, justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.accentText, opacity: pressed ? 0.7 : 1 })}>
                  <AppText variant="bodySmall" style={{ color: c.accentText, fontWeight: '600' }}>
                    {times[i] === 1 ? it.portion : `${times[i] === 0.5 ? '½' : `${times[i]} ×`} ${it.portion.replace(/^1 /, '')}`} · change
                  </AppText>
                </Pressable>
              ) : (
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {it.portion}
                </AppText>
              )}
              <AppText variant="bodySmall" color="onSurfaceVariant" style={{ minWidth: 44, textAlign: 'right' }}>
                {Math.round(it.proteinG * (times[i] ?? 1))} g
              </AppText>
            </View>
          ))}
          {guessed.length ? (
            <AppText variant="bodySmall" color="onSurfaceVariant">
              You didn&apos;t say how much {guessed.map((g) => g.name).join(' or ')}, so Kairo guessed. Tap the dashed amount to fix it.
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="Protein" value={protein} onChangeText={(v) => setProtein(decimalInput(v, { comma: 'decimal', places: 1 }))} keyboardType="decimal-pad" maxLength={4} suffix="g" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Calories" value={calories} onChangeText={(v) => setCalories(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={5} suffix="kcal" />
        </View>
      </View>
      <QtyStepper
        label="Servings"
        value={qty}
        onChange={(n) => setQty(Math.max(1, n))}
        hint={sameToday ? `Already logged today ×${qtyOf(sameToday)}. Saving adds to it.` : qty > 1 ? 'Protein and calories are for one serving.' : undefined}
      />
      {note ? (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {note}
        </AppText>
      ) : null}
      {changedSaved && savedFood ? (
        <View style={{ alignSelf: 'flex-start' }}>
          <Chip label={`Update saved item (was ${savedFood.proteinG} g · ${savedFood.calories} kcal)`} selected={updateSaved} onPress={() => setUpdateSaved((v) => !v)} />
        </View>
      ) : null}
      <AppText variant="bodySmall" color="onSurfaceVariant">
        Hitting your daily protein target completes the protein quest automatically.
      </AppText>
    </FormScreen>
  );
}
