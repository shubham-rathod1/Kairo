import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Avatar } from '@/components/avatar';
import { IconTile, Pill } from '@/components/bits';
import { ActionRow } from '@/components/action-row';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { Section, Surface } from '@/components/section';
import { StatRadar } from '@/components/stat-radar';
import { XpBar } from '@/components/xp-bar';
import { updateLabel } from '@/lib/app-update';
import { trialDaysLeft, useBilling } from '@/lib/billing';
import { rankCreed, rankTitle } from '@/lib/hunt';
import { STAT_META, STATS, TIERS, levelFromXp, statLevel, tierForLevel } from '@/lib/progress';
import type { Stat } from '@/lib/plan/types';
import { useGame } from '@/store/game';
import { useFlame } from '@/store/hunt';
import { useJournal } from '@/store/journal';
import { FLAME, HERO, INK, STAT_COLORS, TIER_COLORS, alpha, radius, space, useTheme } from '@/theme';

export default function StatusScreen() {
  const c = useTheme();
  const statXp = useGame((s) => s.statXp);
  const totalXp = useGame((s) => s.totalXp);
  const flame = useFlame();
  const profile = useGame((s) => s.profile);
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
  const { level } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];
  const levels = Object.fromEntries(STATS.map((s) => [s, statLevel(statXp[s]).level])) as Record<Stat, number>;
  const name = profile?.name ?? 'Player';

  return (
    <TabScreen eyebrow="Hunter status" title={name} glow={colors[0]} accessory={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/account/settings')}
            hitSlop={8}
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surfaceContainerHigh : c.surfaceContainer, borderWidth: 1, borderColor: c.hairline })}>
            <Icon name="settings" size={22} color={c.onSurfaceVariant} />
          </Pressable>
          <Avatar name={name} colors={colors} size={48} />
        </View>
      }>
      <TabHint tab="status" />

      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', marginTop: -space.sm, paddingHorizontal: space.xs }}>
        <Pill label={`${rankTitle(tier.id)} · LV ${level}`} color={colors[0]} icon="shield" />
        <Pill label={`${totalXp.toLocaleString()} XP`} color={c.tertiary} icon="spark" />
        <Pill label={flame.label} color={FLAME[flame.state][1]} icon="flame" />
      </View>

      <Surface tint={alpha(c.secondary, 0.1)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconTile icon="mic" color={c.secondary} size={44} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="title">Your AI journal</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {journalCount ? `${journalCount} entr${journalCount === 1 ? 'y' : 'ies'} · mood and history` : 'Talk about your day; see your mood over time'}
            </AppText>
          </View>
        </View>
        <View style={{ marginTop: space.md }}>
          <Button label="Open journal" variant="tonal" icon="forward" fullWidth onPress={() => router.push('/journal')} />
        </View>
      </Surface>

      <Surface padded={false}>
        <ActionRow icon="trophy" title="Reports" body="Today, this week's gate and the month in numbers" onPress={() => router.push('/reports')} />
        <ActionRow divider icon="spark" title="Kairo Pro" body={proBody} tint={access?.tier === 'free' ? c.tertiary : access?.tier === 'pro' ? c.success : undefined} onPress={() => router.push('/pro')} />
      </Surface>

      <Surface tint={alpha(c.accentStart, 0.1)}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Stat shape
        </AppText>
        <StatRadar levels={levels} size={320} />
        {Object.values(levels).every((l) => l <= 1) ? (
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', marginTop: -space.sm }}>
            Clear quests to grow your shape. Each quest feeds one stat.
          </AppText>
        ) : null}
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
                    <View style={{ gap: space.xs }}>
                      <XpBar progress={s.progress} height={5} colors={[color, alpha(color, 0.6)]} />
                      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ fontSize: 12, lineHeight: 16 }}>
                        {s.into} / {s.needed} XP
                      </AppText>
                    </View>
                  </View>
                </Surface>
              </View>
            );
          })}
        </View>
      </Section>

      <Section title="Hunter ranks">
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
                    <Icon name={reached ? 'shield' : 'lock'} size={18} color={reached ? INK : alpha(tc[0], 0.7)} />
                  </View>
                  {!last ? <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: reached && level >= TIERS[i + 1]!.minLevel ? tc[0] : c.hairline }} /> : null}
                </View>
                <View style={{ flex: 1, paddingTop: 6, paddingBottom: last ? 0 : space.lg, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ gap: 2, flex: 1 }}>
                    <AppText variant="title" style={{ color: reached ? c.onSurface : c.onSurfaceVariant }}>
                      {rankTitle(t.id)}
                    </AppText>
                    {current ? (
                      <AppText variant="bodySmall" style={{ color: tc[0], fontWeight: '700' }}>
                        You are here
                      </AppText>
                    ) : !reached ? (
                      <AppText variant="bodySmall" color="onSurfaceVariant">
                        {rankCreed(t.id)}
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

      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', opacity: 0.7 }}>
        {updateLabel()}
      </AppText>
    </TabScreen>
  );
}
