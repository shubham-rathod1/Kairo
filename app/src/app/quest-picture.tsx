import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { ICON_GROUPS, PHOTO_GROUPS, QUEST_PHOTOS } from '@/lib/quest-pictures';
import { norm } from '@/lib/quest-edits';
import { useQuestDraft } from '@/store/quest-draft';
import { layout, radius, space, useTheme } from '@/theme';

const TILE = 72;

/** Pick a photo or an icon for a quest. Opened from the quest form; the pick goes back through useQuestDraft. */
export default function QuestPictureScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const current = useQuestDraft((s) => s.image);
  const setImage = useQuestDraft((s) => s.setImage);
  const [tab, setTab] = useState<'photos' | 'icons'>(current?.startsWith('icon:') ? 'icons' : 'photos');
  const [query, setQuery] = useState('');
  const q = norm(query);
  const match = (label: string, group: string) => !q || norm(label).includes(q) || norm(group).includes(q);
  const pick = (key: string | undefined) => {
    setImage(key);
    router.back();
  };

  const tile = (key: string, label: string, art: React.ReactNode) => {
    const on = current === key;
    return (
      <Pressable
        key={key}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={label}
        onPress={() => pick(key)}
        style={({ pressed }) => ({ width: TILE, alignItems: 'center', gap: space.xs, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ width: TILE, height: TILE, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', borderWidth: on ? 3 : 1, borderColor: on ? c.accent : c.outlineVariant, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accentSoft }}>
          {art}
        </View>
        <AppText variant="bodySmall" color={on ? 'onSurface' : 'onSurfaceVariant'} numberOfLines={1} style={{ fontWeight: on ? '700' : '400' }}>
          {label}
        </AppText>
      </Pressable>
    );
  };

  const groups =
    tab === 'photos'
      ? PHOTO_GROUPS.map((g) => ({ title: g.title, tiles: g.items.filter((i) => match(i.label, g.title)).map((i) => tile(i.key, i.label, <Image source={QUEST_PHOTOS[i.key]} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />)) }))
      : ICON_GROUPS.map((g) => ({ title: g.title, tiles: g.items.filter((i) => match(i.label, g.title)).map((i) => tile(`icon:${i.key}`, i.label, <Icon name={i.key} size={32} color={c.accentText} />)) }));
  const shown = groups.filter((g) => g.tiles.length);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: layout.gutter, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }} keyboardShouldPersistTaps="handled">
      <Segmented
        value={tab}
        options={[
          { value: 'photos', label: 'Photos', icon: 'image' },
          { value: 'icons', label: 'Icons', icon: 'smiley' },
        ]}
        onChange={setTab}
      />
      <TextField label="Search" value={query} onChangeText={setQuery} placeholder={tab === 'photos' ? 'e.g. run, read, food' : 'e.g. water, sleep, code'} returnKeyType="search" />
      {shown.map((g) => (
        <View key={g.title} style={{ gap: space.md }}>
          <AppText variant="labelSmall" color="onSurfaceVariant">
            {g.title}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>{g.tiles}</View>
        </View>
      ))}
      {shown.length ? null : (
        <AppText variant="body" color="onSurfaceVariant">
          Nothing matches “{query.trim()}”. Try another word.
        </AppText>
      )}
      {current ? <Button label="Use the stat's photo instead" variant="text" size="sm" onPress={() => pick(undefined)} /> : null}
    </ScrollView>
  );
}
