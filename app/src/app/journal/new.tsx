import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { trialDaysLeft, useBilling } from '@/lib/billing';
import { useDictation, type DictationLang } from '@/lib/use-dictation';
import { useGame } from '@/store/game';
import { JOURNAL_QUEST, useJournal } from '@/store/journal';
import { INK, alpha, radius, space, useTheme } from '@/theme';

const LANGS: { id: DictationLang; label: string }[] = [
  { id: 'en-IN', label: 'English' },
  { id: 'hi-IN', label: 'हिंदी / Hinglish' },
];

export default function NewEntry() {
  const c = useTheme();
  /** With an id, this screen edits that entry instead of starting a new one. */
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const editing = useJournal((s) => (editId ? s.entries[editId] : undefined));
  const d = useDictation(editing?.text ?? '');
  const [lang, setLang] = useState<DictationLang>('en-IN');
  const [usedVoice, setUsedVoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const save = useJournal((s) => s.save);
  const edit = useJournal((s) => s.edit);
  const usage = useJournal((s) => s.usage);
  const refresh = useJournal((s) => s.refresh);
  const addQuest = useGame((s) => s.addQuest);
  const autoComplete = useGame((s) => s.autoComplete);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const shown = d.interim ? `${d.text}${d.text ? ' ' : ''}${d.interim}` : d.text;
  const access = useBilling((st) => st.access);
  const days = trialDaysLeft(access);
  const q = usage?.quotas.journal;
  const allowance =
    access?.tier === 'free'
      ? 'Your free AI trial has ended. Your entry still saves; Kairo Pro adds the insight.'
      : days !== null
        ? `Free AI trial: ${days} day${days === 1 ? '' : 's'} left`
        : q && q.remaining === 0
          ? "That's today's insights. Your entry still saves."
          : null;

  const toggleMic = () => {
    if (d.listening) return d.stop();
    setUsedVoice(true);
    void d.start(lang);
  };

  const submit = async () => {
    if (d.listening) d.stop();
    setSaving(true);
    if (editing) {
      await edit(editing.id, d.text || d.interim);
      setSaving(false);
      router.back();
      return;
    }
    const entry = await save(d.text || d.interim, usedVoice ? 'voice' : 'typed');
    addQuest(JOURNAL_QUEST, 'journal');
    autoComplete((x) => x.id === 'journal');
    setSaving(false);
    router.replace({ pathname: '/journal/[id]', params: { id: entry.id, fresh: '1' } });
  };

  return (
    <FormScreen
      title={editing ? 'Edit your entry' : 'How did today go?'}
      body={editing ? 'Change the words, or tap the mic to add more.' : 'Talk or type freely: training, food, money, work, how you felt. You can edit the words before saving.'}
      cta={saving ? 'Saving…' : editing ? 'Save changes' : 'Save entry'}
      canSubmit={(d.text + d.interim).trim().length > 2 && !saving}
      loading={saving}
      onSubmit={submit}
      footer={
        <AppText variant="bodySmall" color="onSurfaceVariant">
          Voice is turned into text on your phone. Only the text is saved, encrypted, and you can delete it anytime.
        </AppText>
      }>
      {d.available ? (
        <View style={{ alignItems: 'center', gap: space.md }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={d.listening ? 'Stop listening' : 'Start talking'}
            onPress={toggleMic}
            style={({ pressed }) => ({
              width: 96,
              height: 96,
              borderRadius: 48,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: d.listening ? c.error : c.secondary,
              borderWidth: 8,
              borderColor: alpha(d.listening ? c.error : c.secondary, 0.25),
              opacity: pressed ? 0.85 : 1,
            })}>
            <Icon name={d.listening ? 'stop' : 'mic'} size={40} color={INK} />
          </Pressable>
          <AppText variant="label" color={d.listening ? 'error' : 'onSurfaceVariant'} accessibilityLiveRegion="polite">
            {d.listening ? 'Listening… tap to stop' : d.text ? 'Tap to keep talking' : 'Tap and talk'}
          </AppText>
          <ChipGroup>
            {LANGS.map((l) => (
              <Chip key={l.id} label={l.label} selected={lang === l.id} onPress={() => setLang(l.id)} />
            ))}
          </ChipGroup>
        </View>
      ) : null}

      {d.error ? (
        <View style={{ backgroundColor: c.errorContainer, borderRadius: radius.md, padding: space.md }}>
          <AppText variant="bodySmall" style={{ color: c.onSurface }}>
            {d.error}
          </AppText>
        </View>
      ) : null}

      <View style={{ backgroundColor: c.surfaceContainer, borderRadius: radius.md, borderWidth: 1, borderColor: c.hairline, padding: space.lg, minHeight: 180 }}>
        <TextInput
          value={shown}
          onChangeText={d.setText}
          editable={!d.listening}
          multiline
          maxLength={5000}
          placeholder={d.available ? 'Your words appear here. Or just type.' : 'Type about your day.'}
          placeholderTextColor={c.onSurfaceVariant}
          textAlignVertical="top"
          accessibilityLabel="Journal entry"
          style={{ color: c.onSurface, fontSize: 16, lineHeight: 24, minHeight: 150 }}
        />
      </View>

      {allowance ? (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {allowance}
        </AppText>
      ) : null}
    </FormScreen>
  );
}
