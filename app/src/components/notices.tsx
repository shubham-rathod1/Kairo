import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { trialDaysLeft, useBilling } from '@/lib/billing';
import { syncNow } from '@/lib/sync';
import { useGuide } from '@/store/guide';
import { useJournal } from '@/store/journal';
import { useOnline } from '@/store/online';
import { alpha, radius, space, useTheme } from '@/theme';

/** On every tab while Kairo's server can't be reached. Logging keeps working; tap to try again. */
export function OfflineBanner() {
  const c = useTheme();
  const online = useOnline((s) => s.online);
  if (online) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Offline. Tap to try again"
      onPress={() => void syncNow().then(() => useJournal.getState().refresh())}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, minHeight: 44, borderRadius: radius.lg, backgroundColor: c.surfaceContainer }}>
      <Icon name="cloudOff" size={18} color={c.onSurfaceVariant} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodySmall" color="onSurface">
          You&apos;re offline. Keep logging; it syncs when you&apos;re back. AI needs a connection.
        </AppText>
      </View>
      <AppText variant="label" color="onSurfaceVariant">
        Retry
      </AppText>
    </Pressable>
  );
}

/**
 * On Quests: the AI trial ending (2 days and 1 day before, and on its last day) and once after it ended,
 * so losing AI is never a surprise. Each notice shows until dismissed.
 */
export function TrialNotice() {
  const c = useTheme();
  const access = useBilling((s) => s.access);
  const seen = useGuide((s) => s.noticesSeen);
  const dismiss = useGuide((s) => s.dismissNotice);
  if (!access || access.tier === 'pro') return null;
  const days = trialDaysLeft(access);
  const key = days !== null ? (days <= 2 ? `ending-${days}` : null) : access.tier === 'free' ? 'ended' : null;
  if (!key || seen[key]) return null;
  const title = days === null ? 'Your AI trial has ended' : days <= 0 ? 'Your AI trial ends today' : `Your AI trial ends in ${days} day${days === 1 ? '' : 's'}`;
  const body =
    days === null
      ? 'Quests, logging, your plan and the journal notebook stay free. Kairo Pro brings back journal insights, chat and spending tips.'
      : 'After it ends, quests, logging and your plan stay free. Keep journal insights, chat and spending tips with Kairo Pro.';
  return (
    <Surface tint={alpha(c.tertiary, 0.12)}>
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <IconTile icon="spark" color={c.tertiary} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="titleSmall">{title}</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {body}
            </AppText>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="See Kairo Pro" size="sm" onPress={() => router.push('/pro')} />
          <Button label="Not now" variant="text" size="sm" onPress={() => dismiss(key)} />
        </View>
      </View>
    </Surface>
  );
}
