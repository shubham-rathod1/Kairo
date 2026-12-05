import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { PhotoHero, Surface } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { ExerciseDemo, NumberBadge, isTimed } from '@/components/train-bits';
import { PHOTOS } from '@/lib/photos';
import { findExercise } from '@/lib/train/catalog';
import { currentLevel, startTemplate } from '@/lib/train/start';
import { LEVELS, findTemplate, minutesFor, setsFor, totalSets, type Level } from '@/lib/train/templates';
import { toastSaved } from '@/store/toast';
import { useTrain } from '@/store/train';
import { alpha, layout, radius, space, useTheme } from '@/theme';

const restLabel = (s: number) => (s >= 120 ? `${Math.round((s / 60) * 2) / 2} min` : `${s} s`);

/** A day template: its moves for a level (each with a demo), and a short guide. */
export default function TemplateScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = findTemplate(id);
  const setLevel = useTrain((s) => s.setLevel);
  const saveRoutine = useTrain((s) => s.saveRoutine);
  const setSplit = useTrain((s) => s.setSplit);
  const [level, setLvl] = useState<Level>(currentLevel());
  const [tab, setTab] = useState<'ex' | 'guide'>('ex');
  const [open, setOpen] = useState(0);
  if (!t) return null;
  const plan = !!t.days;

  const saveCopy = () => {
    saveRoutine({ name: t.name, templateId: t.id, items: t.items.map((it) => ({ ...it, sets: setsFor(it, level) })) });
    toastSaved(`${t.name} saved to My workouts`, null);
  };
  const usePlan = () => {
    setSplit((t.days ?? []).map((d) => ({ name: findTemplate(d)?.name ?? d, templateId: d })), t.days?.length ?? null);
    toastSaved(`${t.name} is your split`, null);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120, gap: layout.section }} showsVerticalScrollIndicator={false}>
        <PhotoHero
          source={PHOTOS[t.photo]}
          height={300}
          style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}
          top={
            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: insets.top }}>
              <GlassButton icon="back" label="Back" onPress={() => router.back()} />
              {plan ? null : <GlassButton icon="bookmark" label="Save to My workouts" onPress={saveCopy} />}
            </View>
          }>
          <View style={{ gap: space.xs }}>
            <AppText variant="labelSmall" style={{ color: alpha(c.onPhoto, 0.85) }}>
              {plan ? 'PLAN' : 'DAY TEMPLATE'}
            </AppText>
            <AppText variant="displaySmall" style={{ color: c.onPhoto, fontSize: 32, lineHeight: 38 }}>
              {t.name}
            </AppText>
            <AppText variant="bodySmall" style={{ color: alpha(c.onPhoto, 0.85) }}>
              {plan ? t.focus : `${t.muscles.join(', ')} · ${minutesFor(t.items, level, isTimed)} min · ${totalSets(t.items, level)} sets`}
            </AppText>
          </View>
        </PhotoHero>

        <View style={{ paddingHorizontal: layout.gutter, gap: space.lg }}>
          {plan ? null : (
            <Segmented
              value={level}
              onChange={(v) => {
                setLvl(v);
                setLevel(v);
              }}
              options={LEVELS}
            />
          )}
          <Segmented value={tab} onChange={setTab} options={[{ value: 'ex', label: plan ? 'Days' : 'Exercises' }, { value: 'guide', label: 'Guide' }]} />

          {tab === 'ex' && plan ? (
            <Surface padded={false}>
              {(t.days ?? []).map((d, i) => {
                const day = findTemplate(d);
                if (!day) return null;
                return (
                  <Pressable
                    key={`${d}-${i}`}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/template', params: { id: d } })}
                    android_ripple={{ color: c.ripple }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                    <NumberBadge n={i + 1} />
                    <View style={{ flex: 1, gap: space.xxs }}>
                      <AppText variant="titleSmall">{day.name}</AppText>
                      <AppText variant="bodySmall" color="onSurfaceVariant">
                        {day.focus} · {day.items.length} moves
                      </AppText>
                    </View>
                    <Icon name="chevron" size={18} color={c.outline} />
                  </Pressable>
                );
              })}
            </Surface>
          ) : null}

          {tab === 'ex' && !plan ? (
            <Surface padded={false}>
              {t.items.map((it, i) => {
                const def = findExercise(it.exerciseId);
                if (!def) return null;
                const on = open === i;
                return (
                  <View key={it.exerciseId} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: on }}
                      accessibilityLabel={`${def.name}, ${setsFor(it, level)} sets of ${it.reps}`}
                      onPress={() => setOpen(on ? -1 : i)}
                      android_ripple={{ color: c.ripple }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
                      <NumberBadge n={i + 1} on={on} />
                      <View style={{ flex: 1, gap: space.xxs }}>
                        <AppText variant="titleSmall">{def.name}</AppText>
                        <AppText variant="bodySmall" color="onSurfaceVariant">
                          {setsFor(it, level)} × {it.reps}
                          {def.track === 'time' ? ' s' : ''}
                          {it.rest ? ` · rest ${restLabel(it.rest)}` : ''}
                        </AppText>
                      </View>
                      <AppText variant="labelSmall" color="onSurfaceVariant">
                        Demo
                      </AppText>
                      <Icon name={on ? 'collapse' : 'expand'} size={16} color={c.onSurfaceVariant} />
                    </Pressable>
                    {on ? (
                      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
                        <ExerciseDemo def={def} />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </Surface>
          ) : null}

          {tab === 'guide' ? (
            <Surface padded={false}>
              {t.guide.map((g, i) => (
                <View key={g.title} style={{ flexDirection: 'row', gap: space.md, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                  <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accentSoft }}>
                    <Icon name={g.icon as IconName} size={18} color={c.accentText} />
                  </View>
                  <View style={{ flex: 1, gap: space.xs }}>
                    <AppText variant="titleSmall">{g.title}</AppText>
                    <AppText variant="bodySmall" color="onSurfaceVariant">
                      {g.body}
                    </AppText>
                  </View>
                </View>
              ))}
            </Surface>
          ) : null}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.gutter, paddingTop: space.md, paddingBottom: insets.bottom + space.md, backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.hairline }}>
        {plan ? (
          <View style={{ flex: 1 }}>
            <Button label="Use as my split" fullWidth onPress={usePlan} />
          </View>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Button label="Save a copy" variant="tonal" fullWidth onPress={saveCopy} />
            </View>
            <View style={{ flex: 1.4 }}>
              <Button label="Start now" icon="start" fullWidth onPress={() => startTemplate(t.id, level)} />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function GlassButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: c.photoGlass, opacity: pressed ? 0.8 : 1 })}>
      <Icon name={icon} size={20} color={c.onPhoto} />
    </Pressable>
  );
}
