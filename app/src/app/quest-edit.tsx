import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import type { Quest, Stat } from '@/lib/plan/types';
import { STAT_META, STATS } from '@/lib/progress';
import { removeQuest, scopeOptions } from '@/lib/quest-actions';
import { QUEST_SIZES, norm } from '@/lib/quest-edits';
import { addedCount, isOneOffQuest, MAX_EXTRA_QUESTS, shownQuests, useGame, type EditScope } from '@/store/game';
import { space } from '@/theme';

/**
 * Rename or remove a quest (with `id`), or add one (with `cadence`). Opened from Edit on the Quests
 * screen or by long-pressing a quest. Ids never change, so XP, done history and alarms stay put.
 */
export default function QuestEditScreen() {
  const params = useLocalSearchParams<{ id?: string; cadence?: Quest['cadence'] }>();
  const quest = useGame((s) => (params.id ? shownQuests(s).find((q) => q.id === params.id) : undefined));
  const extraCount = useGame((s) => addedCount(s.extraQuests));
  const renameQuest = useGame((s) => s.renameQuest);
  const createQuest = useGame((s) => s.createQuest);
  const adding = !params.id;
  const [title, setTitle] = useState(quest?.title ?? '');
  const [stat, setStat] = useState<Stat>('discipline');
  const [size, setSize] = useState<(typeof QUEST_SIZES)[number]['id']>('s');
  const [cadence, setCadence] = useState<Quest['cadence']>(params.cadence === 'weekly' ? 'weekly' : 'daily');
  const [scope, setScope] = useState<EditScope>('always');
  const [error, setError] = useState<string>();

  if (!adding && !quest) {
    return (
      <FormScreen title="Quest not found" body="It may have changed with a new plan." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const oneOff = quest ? isOneOffQuest(quest.id) : false;
  const full = adding && scope === 'always' && extraCount >= MAX_EXTRA_QUESTS;
  const changed = adding ? norm(title).length > 0 : norm(title).length > 0 && title.trim() !== quest?.title;

  const scopePicker = oneOff ? null : (
    <View style={{ gap: space.sm }}>
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Applies to
      </AppText>
      <Segmented value={scope} options={scopeOptions(quest?.cadence ?? cadence)} onChange={setScope} />
    </View>
  );

  return (
    <FormScreen
      title={adding ? 'New quest' : 'Edit quest'}
      body={adding ? undefined : 'Renaming keeps its XP, streak and alarm.'}
      cta={adding ? 'Add quest' : 'Save'}
      canSubmit={changed && !full}
      error={error ?? (full ? `You have ${MAX_EXTRA_QUESTS} added quests. Remove one first, or add this one just for today.` : undefined)}
      onSubmit={() => {
        if (!adding && quest) {
          const taken = shownQuests(useGame.getState()).some((q) => q.id !== quest.id && norm(q.title) === norm(title));
          if (taken) return setError('Another quest already has that name.');
          renameQuest(quest.id, title, scope);
          router.back();
          return;
        }
        const xp = QUEST_SIZES.find((s) => s.id === size)?.xp ?? 10;
        const res = createQuest({ title, stat, cadence, xp }, scope);
        if (res === 'duplicate') return setError('That quest is already on your list.');
        if (res === 'full') return setError(`You have ${MAX_EXTRA_QUESTS} added quests. Remove one first.`);
        router.back();
      }}
      footer={
        quest ? (
          <Button
            label="Remove quest"
            variant="danger"
            icon="delete"
            onPress={() =>
              confirm(
                `Remove “${quest.title}”?`,
                `${oneOff ? 'It comes off your list.' : scope === 'period' ? (quest.cadence === 'weekly' ? 'Just for this week.' : 'Just for today.') : 'From your list from now on.'} XP you already earned stays.`,
                'Remove',
                () => {
                  removeQuest(quest.id, oneOff ? 'period' : scope);
                  router.back();
                },
              )
            }
          />
        ) : undefined
      }>
      <TextField label="Quest" value={title} onChangeText={(t) => (setTitle(t), setError(undefined))} placeholder="e.g. Read 10 pages" autoFocus={adding} maxLength={60} returnKeyType="done" />

      {adding ? (
        <>
          <View style={{ gap: space.sm }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Stat
            </AppText>
            <ChipGroup>
              {STATS.map((s) => (
                <Chip key={s} label={STAT_META[s].label} selected={stat === s} onPress={() => setStat(s)} />
              ))}
            </ChipGroup>
          </View>
          <View style={{ gap: space.sm }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Size
            </AppText>
            <ChipGroup>
              {QUEST_SIZES.map((s) => (
                <Chip key={s.id} label={`${s.label} · ${s.xp} XP`} selected={size === s.id} onPress={() => setSize(s.id)} />
              ))}
            </ChipGroup>
          </View>
          <View style={{ gap: space.sm }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Repeats
            </AppText>
            <Segmented
              value={cadence}
              options={[
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
              ]}
              onChange={setCadence}
            />
          </View>
        </>
      ) : null}

      {scopePicker}
    </FormScreen>
  );
}
