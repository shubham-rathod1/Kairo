import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip } from '@/components/chip';
import type { ItemKind } from '@/lib/items';
import { space } from '@/theme';

export type QuickPick = { key: string; label: string };

/**
 * One horizontal row of quick picks from My items (then built-ins), with Manage at the end.
 * Tapping fills the form; tapping the selected pick again logs it (onRepeat).
 */
export function QuickPicks({ title, picks, selected, onPick, onRepeat, manage, empty }: { title: string; picks: QuickPick[]; selected: string[]; onPick: (key: string) => void; onRepeat?: (key: string) => void; manage: ItemKind; empty?: string }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          {title}
        </AppText>
        <Pressable accessibilityRole="button" accessibilityLabel="Manage my items" hitSlop={10} onPress={() => router.push({ pathname: '/my-items', params: { kind: manage } })}>
          <AppText variant="labelSmall" color="primary">
            Manage
          </AppText>
        </Pressable>
      </View>
      {picks.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -space.xl }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl }}>
          {picks.map((p) => (
            <Chip key={p.key} label={p.label} selected={selected.includes(p.key)} onPress={() => (selected.includes(p.key) && onRepeat ? onRepeat(p.key) : onPick(p.key))} />
          ))}
        </ScrollView>
      ) : (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {empty ?? 'Nothing matches. Saving adds it here for next time.'}
        </AppText>
      )}
    </View>
  );
}
