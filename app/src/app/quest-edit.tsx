import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { QuestThumb } from '@/components/quest-row';
import { QuestTimeFields, type QuestTime } from '@/components/quest-time';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import type { Stat } from '@/lib/plan/types';
import { STAT_META, STATS } from '@/lib/progress';
import { removeQuest, scopeOptions } from '@/lib/quest-actions';
import { DAY_LETTERS, DAY_NAMES, WEEKDAYS, WEEKENDS, isEveryDay, toggleDay } from '@/lib/quest-days';
import { QUEST_SIZES, norm } from '@/lib/quest-edits';
import { requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { addedCount, isOneOffQuest, MAX_EXTRA_QUESTS, newQuestId, shownQuests, useGame, type EditScope } from '@/store/game';
import { useQuestAlarms } from '@/store/quest-alarms';
import { useQuestDraft } from '@/store/quest-draft';
import { alpha, radius, space, useTheme } from '@/theme';

type Repeat = 'daily' | 'weekly' | 'custom';
const PRESETS = [
  { mask: WEEKDAYS, label: 'Weekdays' },
  { mask: WEEKENDS, label: 'Weekends' },
];

/**
 * Add a quest (with `cadence`) or edit one (with `id`): name and picture, stat and size, how it repeats
 * (Daily, Weekly, or Custom days), and an optional time with an alert. Ids never change on edit, so XP,
 * done history and alarms stay put.
 */
export default function QuestEditScreen() {
  const c = useTheme();
  const params = useLocalSearchParams<{ id?: string; cadence?: 'daily' | 'weekly' }>();
  const quest = useGame((s) => (params.id ? shownQuests(s).find((q) => q.id === params.id) : undefined));
  const extraCount = useGame((s) => addedCount(s.extraQuests));
  const renameQuest = useGame((s) => s.renameQuest);
  const createQuest = useGame((s) => s.createQuest);
  const setQuestLook = useGame((s) => s.setQuestLook);
  const existingAlarm = useQuestAlarms((s) => (params.id ? s.alarms[params.id] : undefined));
  const adding = !params.id;

  const [title, setTitle] = useState(quest?.title ?? '');
  const [stat, setStat] = useState<Stat>('discipline');
  const [size, setSize] = useState<(typeof QUEST_SIZES)[number]['id']>('s');
  const [repeat, setRepeat] = useState<Repeat>(quest ? (quest.cadence === 'daily' && !isEveryDay(quest.days) ? 'custom' : quest.cadence) : params.cadence === 'weekly' ? 'weekly' : 'daily');
  const [days, setDays] = useState(quest?.days != null && !isEveryDay(quest.days) ? quest.days : WEEKDAYS);
  const [scope, setScope] = useState<EditScope>('always');
  const [time, setTime] = useState<QuestTime>({
    on: existingAlarm?.on ?? false,
    minutes: existingAlarm?.minutes ?? 7 * 60,
    alert: existingAlarm ? existingAlarm.alert !== false : true,
    lead: existingAlarm?.lead ?? 0,
  });
  const [error, setError] = useState<string>();
  const [denied, setDenied] = useState(false);

  // The picture travels through a small store, so the picture screen can hand it back.
  const image = useQuestDraft((s) => s.image);
  const setImage = useQuestDraft((s) => s.setImage);
  useEffect(() => {
    setImage(quest?.image);
    // Only when the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!adding && !quest) {
    return (
      <FormScreen title="Quest Not Found" body="It may have changed with a new plan." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const oneOff = quest ? isOneOffQuest(quest.id) : false;
  const cadence = repeat === 'weekly' ? 'weekly' : 'daily';
  // Custom days always repeat; "Just today" and "This week" only exist for Daily and Weekly.
  const addScope: EditScope = repeat === 'custom' ? 'always' : scope;
  const full = adding && addScope === 'always' && extraCount >= MAX_EXTRA_QUESTS;
  const renamed = !adding && norm(title).length > 0 && title.trim() !== quest?.title;
  const canRepeat = adding || (quest?.cadence === 'daily' && !oneOff);

  /** Save the time and alert, asking for notification permission first when it should ring. */
  const saveTime = async (id: string): Promise<boolean> => {
    const store = useQuestAlarms.getState();
    if (!time.on) {
      if (existingAlarm) store.remove(id);
      return true;
    }
    if (time.alert && !(await requestReminderPermission())) {
      setDenied(true);
      return false;
    }
    store.set(id, { on: true, minutes: time.minutes, lead: time.lead, alert: time.alert });
    return true;
  };

  const submit = async () => {
    setError(undefined);
    const look = { days: repeat === 'custom' && !isEveryDay(days) ? days : undefined, image };
    if (!adding && quest) {
      if (renamed) {
        const taken = shownQuests(useGame.getState()).some((q) => q.id !== quest.id && norm(q.title) === norm(title));
        if (taken) return setError('Another quest already has that name.');
      }
      if (!(await saveTime(quest.id))) return;
      if (renamed) renameQuest(quest.id, title, oneOff ? 'period' : scope);
      if ((look.days ?? null) !== (quest.days ?? null) || (look.image ?? null) !== (quest.image ?? null)) setQuestLook(quest.id, canRepeat ? look : { days: quest.days, image });
      void rescheduleReminders();
      router.back();
      return;
    }
    const xp = QUEST_SIZES.find((s) => s.id === size)?.xp ?? 10;
    const taken = shownQuests(useGame.getState()).some((q) => norm(q.title) === norm(title));
    if (taken) return setError('That quest is already on your list.');
    const id = newQuestId(addScope);
    if (!(await saveTime(id))) return;
    const res = createQuest({ title, stat, cadence, xp, ...look }, addScope, id);
    if (res !== 'ok') {
      useQuestAlarms.getState().remove(id);
      return setError(res === 'full' ? `You have ${MAX_EXTRA_QUESTS} added quests. Remove one first.` : 'That quest is already on your list.');
    }
    void rescheduleReminders();
    router.back();
  };

  const askRemove = () => {
    if (!quest) return;
    const gone = (s: EditScope) => {
      removeQuest(quest.id, s);
      router.back();
    };
    const note = 'XP you already earned stays.';
    if (oneOff || process.env.EXPO_OS === 'web') {
      if (process.env.EXPO_OS !== 'web' || globalThis.confirm?.(`Remove “${quest.title}”?\n\n${note}`)) gone(oneOff ? 'period' : 'always');
      return;
    }
    const weekly = quest.cadence === 'weekly';
    Alert.alert(`Remove “${quest.title}”?`, note, [
      { text: 'Cancel', style: 'cancel' },
      { text: weekly ? 'This week' : 'Just today', onPress: () => gone('period') },
      { text: weekly ? 'Every week' : 'Every day', style: 'destructive', onPress: () => gone('always') },
    ]);
  };

  const label = (text: string) => (
    <AppText variant="labelSmall" color="onSurfaceVariant">
      {text}
    </AppText>
  );

  const dayPicker = (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {DAY_LETTERS.map((d, i) => {
          const on = (days & (1 << i)) !== 0;
          return (
            <Pressable
              key={i}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={DAY_NAMES[i]}
              onPress={() => setDays((m) => toggleDay(m, i))}
              style={({ pressed }) => ({
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? c.accent : c.surfaceContainer,
                borderWidth: on ? 0 : 1,
                borderColor: c.hairline,
                opacity: pressed ? 0.7 : 1,
              })}>
              <AppText variant="label" style={{ color: on ? c.onAccent : c.onSurfaceVariant, fontWeight: '700' }}>
                {d}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <ChipGroup>
        {PRESETS.map((p) => (
          <Chip key={p.label} label={p.label} selected={days === p.mask} onPress={() => setDays(p.mask)} />
        ))}
      </ChipGroup>
    </View>
  );

  const repeatOptions: { value: Repeat; label: string }[] = adding
    ? [
        { value: 'daily', label: 'Daily' },
        { value: 'weekly', label: 'Weekly' },
        { value: 'custom', label: 'Custom' },
      ]
    : [
        { value: 'daily', label: 'Every day' },
        { value: 'custom', label: 'Custom days' },
      ];

  return (
    <FormScreen
      title={adding ? 'New Quest' : 'Edit Quest'}
      body={adding ? undefined : 'Changes keep its XP and streak.'}
      cta={adding ? 'Add quest' : 'Save'}
      canSubmit={norm(title).length > 0 && !full}
      missing={full ? undefined : 'Give the quest a name'}
      error={error ?? (full ? `You have ${MAX_EXTRA_QUESTS} added quests. Remove one first, or add this one just for today.` : undefined)}
      onSubmit={submit}
      footer={quest ? <Button label="Remove quest" variant="danger" icon="delete" onPress={askRemove} /> : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose a picture"
          onPress={() => router.push('/quest-picture')}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, marginBottom: 2 })}>
          <QuestThumb quest={{ stat: quest?.stat ?? stat, image }} size={56} />
          <View style={{ position: 'absolute', right: -4, bottom: -4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent, borderWidth: 2, borderColor: c.background }}>
            <Icon name="edit" size={12} color={c.onAccent} />
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <TextField label="Quest" value={title} onChangeText={(t) => (setTitle(t), setError(undefined))} placeholder="e.g. Read 10 pages" autoFocus={adding} maxLength={60} returnKeyType="done" />
        </View>
      </View>

      {adding ? (
        <>
          <View style={{ gap: space.sm }}>
            {label('Stat')}
            <ChipGroup>
              {STATS.map((s) => (
                <Chip key={s} label={STAT_META[s].label} selected={stat === s} onPress={() => setStat(s)} />
              ))}
            </ChipGroup>
          </View>
          <View style={{ gap: space.sm }}>
            {label('Size')}
            <ChipGroup>
              {QUEST_SIZES.map((s) => (
                <Chip key={s.id} label={`${s.label} · ${s.xp} XP`} selected={size === s.id} onPress={() => setSize(s.id)} />
              ))}
            </ChipGroup>
          </View>
        </>
      ) : null}

      {canRepeat ? (
        <View style={{ gap: space.md }}>
          {label('Repeat')}
          <Segmented value={repeat} options={repeatOptions} onChange={setRepeat} />
          {repeat === 'custom' ? (
            dayPicker
          ) : adding ? (
            <Segmented value={scope} options={scopeOptions(cadence)} onChange={setScope} />
          ) : null}
        </View>
      ) : null}

      {renamed && !oneOff ? (
        <View style={{ gap: space.sm }}>
          {label('New name applies to')}
          <Segmented value={scope} options={scopeOptions(quest?.cadence ?? cadence)} onChange={setScope} />
        </View>
      ) : null}

      <QuestTimeFields value={time} onChange={(t) => (setTime(t), setDenied(false))} />

      {denied ? (
        <View style={{ backgroundColor: alpha(c.error, 0.12), borderRadius: radius.md, padding: space.lg, gap: space.md }}>
          <AppText variant="bodySmall">Notifications are blocked for Kairo. Allow them in settings, or pick “No alert” to keep just the time.</AppText>
          <Button label="Open settings" variant="tonal" size="sm" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
    </FormScreen>
  );
}
