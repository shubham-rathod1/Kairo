import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { confirm } from '@/lib/confirm';
import { STAT_META, STATS, TIERS, levelFromXp, statLevel } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { useReminders } from '@/store/reminders';
import { space, useTheme } from '@/theme';

export default function StatusScreen() {
  const c = useTheme();
  const statXp = useGame((s) => s.statXp);
  const totalXp = useGame((s) => s.totalXp);
  const redoPlan = useGame((s) => s.redoPlan);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const pending = useLogs((s) => Object.values(s.workouts).concat(Object.values(s.meals) as never, Object.values(s.transactions) as never).filter((r) => r.dirty).length);
  const progressDirty = useGame((s) => s.progressDirty);
  const remindersOn = useReminders((s) => s.enabled);
  const unsynced = pending + (progressDirty ? 1 : 0);
  const { level } = levelFromXp(totalXp);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
      <Section title="Stats">
        <Surface padded={false}>
          {STATS.map((stat, i) => {
            const s = statLevel(statXp[stat]);
            return (
              <View key={stat} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.outlineVariant }}>
                <Icon name={STAT_META[stat].icon} size={22} color={c.secondary} />
                <View style={{ flex: 1, gap: space.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="titleSmall">{STAT_META[stat].label}</AppText>
                    <AppText variant="labelSmall" color="onSurfaceVariant">
                      LV {s.level}
                    </AppText>
                  </View>
                  <XpBar progress={s.progress} height={6} />
                </View>
              </View>
            );
          })}
        </Surface>
      </Section>

      <Section title="Tiers">
        <Surface padded={false}>
          {TIERS.map((t, i) => {
            const reached = level >= t.minLevel;
            return (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: c.outlineVariant }}>
                <Icon name={reached ? 'trophy' : 'circle'} size={22} color={reached ? c.tertiary : c.outline} />
                <AppText variant="titleSmall" color={reached ? 'onSurface' : 'onSurfaceVariant'} style={{ flex: 1 }}>
                  {t.name}
                </AppText>
                <AppText variant="label" color="onSurfaceVariant">
                  LV {t.minLevel}
                </AppText>
              </View>
            );
          })}
        </Surface>
      </Section>

      <Section title="Account">
        <Surface padded={false}>
          <ActionRow icon="mail" title={email ?? 'Signed in'} body={unsynced ? `${unsynced} change${unsynced > 1 ? 's' : ''} waiting to sync` : 'Everything is backed up'} trailingIcon={unsynced ? 'cloudOff' : 'cloud'} />
          <ActionRow icon="schedule" title="Reminders" body={remindersOn ? 'On' : 'Off'} onPress={() => router.push('/account/reminders')} divider />
          <ActionRow icon="refresh" title="Redo my plan" body="Answer the questions again. XP and history stay." onPress={redoPlan} divider />
          <ActionRow icon="lock" title="Change password" onPress={() => router.push('/account/password')} divider />
          <ActionRow
            icon="logout"
            title="Sign out"
            divider
            onPress={() =>
              confirm('Sign out?', unsynced ? 'Some changes have not synced yet and will be lost on this device.' : 'Your progress is saved to your account.', 'Sign out', () => void signOut())
            }
          />
          <ActionRow icon="delete" title="Delete account" danger onPress={() => router.push('/account/delete')} divider />
        </Surface>
      </Section>
    </ScrollView>
  );
}

function ActionRow({ icon, title, body, onPress, divider, danger, trailingIcon }: { icon: IconName; title: string; body?: string; onPress?: () => void; divider?: boolean; danger?: boolean; trailingIcon?: IconName }) {
  const c = useTheme();
  const color = danger ? c.error : c.onSurfaceVariant;
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: c.ripple }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, minHeight: 56, paddingVertical: space.md, borderTopWidth: divider ? 1 : 0, borderTopColor: c.outlineVariant }}>
      <Icon name={icon} size={22} color={color} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall" style={danger ? { color: c.error } : undefined}>
          {title}
        </AppText>
        {body ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        ) : null}
      </View>
      {trailingIcon ? <Icon name={trailingIcon} size={20} color={c.onSurfaceVariant} /> : onPress ? <Icon name="chevron" size={22} color={c.onSurfaceVariant} /> : null}
    </Pressable>
  );
}
