import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { QtyStepper } from '@/components/qty-stepper';
import { Surface } from '@/components/section';
import { NumberBadge } from '@/components/train-bits';
import { TEMPLATES, isRestName } from '@/lib/train/templates';
import { useGame } from '@/store/game';
import { toastSaved } from '@/store/toast';
import { activeSplit, suggestedSplit, useTrain, type SplitDay } from '@/store/train';
import { space, useTheme } from '@/theme';

const REST: SplitDay = { name: 'Rest & mobility', templateId: 'rest' };

/** Your split: pick any template or your own workout for each day. Kairo's plan is only the starting point. */
export default function SplitScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const setup = useTrain();
  const [days, setDays] = useState<SplitDay[]>(() => activeSplit(setup, plan));
  const [perWeek, setPerWeek] = useState(setup.daysPerWeek ?? plan?.training.daysPerWeek ?? 3);
  const [open, setOpen] = useState<number | null>(null);
  const options: SplitDay[] = [
    ...TEMPLATES.filter((t) => !t.days && t.id !== 'rest').map((t) => ({ name: t.name, templateId: t.id })),
    ...setup.routines.map((r) => ({ name: r.name, routineId: r.id })),
    REST,
  ];
  const same = (a: SplitDay, b: SplitDay) => a.name === b.name && a.templateId === b.templateId && a.routineId === b.routineId;
  const training = days.filter((d) => !isRestName(d.name)).length;

  return (
    <FormScreen
      title="Your split"
      body="Pick what you train on each day. Kairo moves to the next day after each session, so a missed day just waits."
      cta="Save split"
      canSubmit={days.length > 0}
      missing="Add at least one day"
      onSubmit={() => {
        setup.setSplit(days, perWeek);
        toastSaved('Split saved', null);
        router.back();
      }}
      footer={
        plan?.training.split.length ? (
          <Button
            label="Use Kairo's suggestion"
            variant="text"
            icon="spark"
            onPress={() => {
              setDays(suggestedSplit(plan));
              setPerWeek(plan.training.daysPerWeek);
              setup.setSplit(null, null);
              toastSaved("Back to Kairo's suggestion", null);
              router.back();
            }}
          />
        ) : undefined
      }>
      <QtyStepper label="Sessions a week" value={perWeek} onChange={(n) => setPerWeek(Math.min(7, Math.max(1, n)))} hint={`Your split has ${training} training day${training === 1 ? '' : 's'}`} />
      <Surface padded={false}>
        {days.map((d, i) => (
          <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.xs, minHeight: 64 }}>
              <NumberBadge n={i + 1} on={open === i} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Day ${i + 1}, ${d.name}. Change`} onPress={() => setOpen(open === i ? null : i)} style={{ flex: 1, paddingVertical: space.md, gap: space.xxs }}>
                <AppText variant="titleSmall">{d.name}</AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {open === i ? 'Pick a workout below' : 'Tap to change'}
                </AppText>
              </Pressable>
              {days.length > 1 ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove day ${i + 1}`} hitSlop={8} onPress={() => setDays((x) => x.filter((_, j) => j !== i))} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="close" size={18} color={c.outline} />
                </Pressable>
              ) : null}
            </View>
            {open === i ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.lg }}>
                {options.map((o) => (
                  <Chip
                    key={`${o.templateId ?? o.routineId}`}
                    label={o.name}
                    selected={same(o, d)}
                    onPress={() => {
                      setDays((x) => x.map((y, j) => (j === i ? o : y)));
                      setOpen(null);
                    }}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ))}
      </Surface>
      {days.length < 7 ? (
        <Button
          label="Add a day"
          variant="tonal"
          icon="add"
          onPress={() => {
            setDays((x) => [...x, options[0]!]);
            setOpen(days.length);
          }}
        />
      ) : null}
    </FormScreen>
  );
}
