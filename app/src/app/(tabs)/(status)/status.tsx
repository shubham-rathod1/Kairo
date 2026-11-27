import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Avatar } from '@/components/avatar';
import { IconTile, Pill } from '@/components/bits';
import { Icon, type IconName } from '@/components/icon';
import { TabScreen } from '@/components/screen';
import { Section, Surface } from '@/components/section';
import { StatRadar } from '@/components/stat-radar';
import { XpBar } from '@/components/xp-bar';
import { trialDaysLeft, useBilling } from '@/lib/billing';
import { confirm } from '@/lib/confirm';
import { STAT_META, STATS, TIERS, levelFromXp, statLevel, tierForLevel } from '@/lib/progress';
import type { Stat } from '@/lib/plan/types';
import { useAuth } from '@/store/auth';
import { streak, useGame } from '@/store/game';
import { useJournal } from '@/store/journal';
import { useLogs } from '@/store/logs';
import { useReminders } from '@/store/reminders';
import { STAT_COLORS, TIER_COLORS, alpha, radius, space, useTheme } from '@/theme';

export default function StatusScreen() {
  const c = useTheme();
  const statXp = useGame((s) => s.statXp);
  const totalXp = useGame((s) => s.totalXp);
  const activeDays = useGame((s) => s.activeDays);
  const profile = useGame((s) => s.profile);
  const redoPlan = useGame((s) => s.redoPlan);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const pending = useLogs((s) => Object.values(s.workouts).concat(Object.values(s.meals) as never, Object.values(s.transactions) as never).filter((r) => r.dirty).length);
  const progressDirty = useGame((s) => s.progressDirty);
  const remindersOn = useReminders((s) => s.enabled);
  const journalCount = useJournal((s) => Object.keys(s.entries).length);
  const access = useBilling((s) => s.access);
  const trialDays = trialDaysLeft(access);
  const proBody =
    access?.tier === 'pro'
      ? 'Active · every AI feature on'
      : trialDays !== null
        ? `Free AI trial · ${trialDays} day${trialDays === 1 ? '' : 's'} left`
        : access
          ? 'Trial ended · bring AI insights back'
          : 'AI insights, quest ideas and plan refresh';
  const unsynced = pending + (progressDirty ? 1 : 0);
  const { level } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];
  const levels = Object.fromEntries(STATS.map((s) => [s, statLevel(statXp[s]).level])) as Record<Stat, number>;
  const name = profile?.name ?? 'Player';

  return (
    <TabScreen eyebrow="Player status" title={name} glow={colors[0]} accessory={<Avatar name={name} colors={colors} size={48} />}>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', marginTop: -space.sm, paddingHorizontal: space.xs }}>
        <Pill label={`${tier.name} · LV ${level}`} color={colors[0]} icon="shield" />
        <Pill label={`${totalXp.toLocaleString()} XP`} color={c.tertiary} icon="spark" />
        <Pill label={`${streak(activeDays)} day streak`} color="#FF8A3D" icon="flame" />
      </View>

      <Surface tint={alpha(c.accentStart, 0.1)}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Stat shape
        </AppText>
        <StatRadar levels={levels} size={320} />
      </Surface>

      <Section title="Stats">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {STATS.map((stat) => {
            const s = statLevel(statXp[stat]);
            const color = STAT_COLORS[stat];
            return (
              <View key={stat} style={{ width: '48.5%' }}>
                <Surface tint={alpha(color, 0.1)}>
                  <View style={{ gap: space.md }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <IconTile icon={STAT_META[stat].icon} color={color} size={34} />
                      <AppText variant="number" style={{ color }}>
                        {s.level}
                      </AppText>
                    </View>
                    <AppText variant="titleSmall">{STAT_META[stat].label}</AppText>
                    <XpBar progress={s.progress} height={5} colors={[color, alpha(color, 0.6)]} />
                  </View>
                </Surface>
              </View>
            );
          })}
        </View>
      </Section>

      <Section title="Tier ladder">
        <Surface>
          {TIERS.map((t, i) => {
            const reached = level >= t.minLevel;
            const current = t.id === tier.id;
            const tc = TIER_COLORS[t.id] ?? colors;
            const last = i === TIERS.length - 1;
            return (
              <View key={t.id} style={{ flexDirection: 'row', gap: space.lg }}>
                <View style={{ alignItems: 'center', width: 36 }}>
                  <View style={{ width: 36, height: 36, borderRadius: radius.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: reached ? 0 : 1.5, borderColor: alpha(tc[0], 0.5) }}>
                    {reached ? <LinearGradient colors={tc} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
                    <Icon name={reached ? 'shield' : 'lock'} size={18} color={reached ? '#0A0A12' : alpha(tc[0], 0.7)} />
                  </View>
                  {!last ? <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: reached && level >= TIERS[i + 1]!.minLevel ? tc[0] : c.hairline }} /> : null}
                </View>
                <View style={{ flex: 1, paddingTop: 6, paddingBottom: last ? 0 : space.lg, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ gap: 2 }}>
                    <AppText variant="title" style={{ color: reached ? c.onSurface : c.onSurfaceVariant }}>
                      {t.name}
                    </AppText>
                    {current ? (
                      <AppText variant="bodySmall" style={{ color: tc[0], fontWeight: '700' }}>
                        You are here
                      </AppText>
                    ) : null}
                  </View>
                  <AppText variant="labelSmall" color="onSurfaceVariant" style={{ paddingTop: 4 }}>
                    LV {t.minLevel}
                  </AppText>
                </View>
              </View>
            );
          })}
        </Surface>
      </Section>

      <Section title="Account">
        <Surface padded={false}>
          <ActionRow icon="mail" title={email ?? 'Signed in'} body={unsynced ? `${unsynced} change${unsynced > 1 ? 's' : ''} waiting to sync` : 'Everything is backed up'} trailingIcon={unsynced ? 'cloudOff' : 'cloud'} tint={unsynced ? c.tertiary : c.success} />
          <ActionRow icon="spark" title="Kairo Pro" body={proBody} tint={access?.tier === 'free' ? c.tertiary : access?.tier === 'pro' ? c.success : undefined} onPress={() => router.push('/pro')} divider />
          <ActionRow icon="book" title="Journal" body={journalCount ? `${journalCount} entr${journalCount === 1 ? 'y' : 'ies'} · mood and history` : 'Talk about your day; see your mood over time'} onPress={() => router.push('/journal')} divider />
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
    </TabScreen>
  );
}

function ActionRow({ icon, title, body, onPress, divider, danger, trailingIcon, tint }: { icon: IconName; title: string; body?: string; onPress?: () => void; divider?: boolean; danger?: boolean; trailingIcon?: IconName; tint?: string }) {
  const c = useTheme();
  const color = danger ? c.error : (tint ?? c.onSurfaceVariant);
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: c.ripple }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 60, paddingVertical: space.md, borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
      <IconTile icon={icon} color={color} size={36} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall" style={danger ? { color: c.error } : undefined} numberOfLines={1}>
          {title}
        </AppText>
        {body ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        ) : null}
      </View>
      {trailingIcon ? <Icon name={trailingIcon} size={20} color={color} /> : onPress ? <Icon name="chevron" size={22} color={c.outline} /> : null}
    </Pressable>
  );
}
