import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { ActionRow } from '@/components/action-row';
import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { HeroCard, Section, Surface } from '@/components/section';
import { updateLabel } from '@/lib/app-update';
import { trialDaysLeft, useBilling } from '@/lib/billing';
import { STAT_META, STATS, TIERS, levelFromXp, nextTier, statLevel, streakLabel, tierForLevel } from '@/lib/progress';
import { streak, useGame } from '@/store/game';
import { useJournal } from '@/store/journal';
import { INK, STAT_COLORS, TIER_COLORS, alpha, radius, space, useTheme } from '@/theme';

export default function StatusScreen() {
  const c = useTheme();
  const statXp = useGame((s) => s.statXp);
  const totalXp = useGame((s) => s.totalXp);
  const activeDays = useGame((s) => s.activeDays);
  const profile = useGame((s) => s.profile);
  const plan = useGame((s) => s.plan);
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
  const lv = levelFromXp(totalXp);
  const { level } = lv;
  const nextT = nextTier(level);
  const tier = tierForLevel(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];
  const name = profile?.name ?? 'Player';

  return (
    <TabScreen eyebrow="Player status" title={name} accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => router.push('/account/settings')}
          hitSlop={8}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surfaceContainerHigh : c.surfaceContainer })}>
          <Icon name="settings" size={22} color={c.onSurface} />
        </Pressable>
      }>
      <TabHint tab="status" />

      <HeroCard bg={c.statusContainer}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: c.status }}>
            <Icon name="shield" size={36} color={c.onStatus} />
          </View>
          <View style={{ flex: 1, gap: space.xs }}>
            <AppText variant="labelSmall" style={{ color: c.onStatusContainer }}>
              Rank · Level {level}
            </AppText>
            <AppText variant="headline" style={{ color: c.onStatusContainer, fontSize: 28, lineHeight: 34 }}>
              {tier.name} hunter
            </AppText>
          </View>
        </View>
        <View style={{ gap: space.sm }}>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: alpha(c.onStatusContainer, 0.18), overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(3, Math.round(lv.progress * 100))}%`, height: 10, borderRadius: 5, backgroundColor: c.status }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            <AppText variant="bodySmall" style={{ color: c.onStatusContainer }}>
              {lv.into.toLocaleString()} / {lv.needed.toLocaleString()} XP
            </AppText>
            {nextT ? (
              <AppText variant="bodySmall" style={{ color: c.onStatusContainer }}>
                {nextT.name} hunter at Lv {nextT.minLevel}
              </AppText>
            ) : null}
          </View>
        </View>
      </HeroCard>

      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        {[
          { icon: 'flame' as const, label: streakLabel(streak(activeDays)), color: c.primary },
          { icon: 'spark' as const, label: `${totalXp.toLocaleString()} XP in all`, color: c.tertiary },
        ].map((chip) => (
          <View key={chip.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, height: 36, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: c.surfaceContainer }}>
            <Icon name={chip.icon} size={16} color={chip.color} />
            <AppText variant="bodySmall" style={{ fontWeight: '500' }}>
              {chip.label}
            </AppText>
          </View>
        ))}
      </View>

      <Section title="Stats">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {STATS.map((stat) => {
            const st = statLevel(statXp[stat]);
            const color = STAT_COLORS[stat];
            return (
              <View key={stat} accessible accessibilityLabel={`${STAT_META[stat].label}, level ${st.level}`} style={{ width: '31.8%', padding: space.md, gap: space.sm, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surfaceContainer }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <IconTile icon={STAT_META[stat].icon} color={color} size={32} />
                  <AppText variant="number" style={{ color }}>
                    {st.level}
                  </AppText>
                </View>
                <AppText variant="bodySmall" numberOfLines={1} style={{ fontWeight: '500' }}>
                  {STAT_META[stat].label}
                </AppText>
                <View style={{ height: 4, borderRadius: 2, backgroundColor: c.surfaceContainerHighest, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.round(st.progress * 100)}%`, height: 4, borderRadius: 2, backgroundColor: color }} />
                </View>
              </View>
            );
          })}
        </View>
      </Section>

      {plan?.dreams.length ? (
        <Section title="Dreams">
          <View style={{ gap: space.sm }}>
            {plan.dreams.map((d) => (
              <Surface key={d.dream}>
                <View style={{ gap: space.md }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <IconTile icon="flag" color={c.primary} size={38} />
                    <AppText variant="title" style={{ flex: 1 }}>
                      {d.dream}
                    </AppText>
                  </View>
                  <View style={{ gap: space.sm, paddingLeft: space.xs }}>
                    {d.milestones.map((ms, i) => (
                      <View key={ms} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
                        <View style={{ alignItems: 'center', width: 28 }}>
                          <View style={{ width: 22, height: 22, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c.primary, 0.16) }}>
                            <AppText variant="labelSmall" style={{ color: c.primary, letterSpacing: 0, fontSize: 10.5 }}>
                              {i + 1}
                            </AppText>
                          </View>
                        </View>
                        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1, paddingTop: 2 }}>
                          {ms}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              </Surface>
            ))}
          </View>
        </Section>
      ) : null}

      <Surface padded={false}>
        <ActionRow icon="trophy" title="Reports" body="Today, this week and this month" onPress={() => router.push('/reports')} />
        <ActionRow divider icon="mic" title="Journal" body={journalCount ? `${journalCount} entr${journalCount === 1 ? 'y' : 'ies'} · mood and history` : 'Talk about your day'} onPress={() => router.push('/journal')} />
        <ActionRow divider icon="spark" title="Kairo Pro" body={proBody} tint={access?.tier === 'pro' ? c.success : c.tertiary} onPress={() => router.push('/pro')} />
      </Surface>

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
                  <View style={{ width: 36, height: 36, borderRadius: radius.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: reached ? tc[0] : c.surfaceContainerHighest }}>
                    <Icon name={reached ? 'shield' : 'lock'} size={18} color={reached ? INK : c.onSurfaceVariant} />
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

      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', opacity: 0.7 }}>
        {updateLabel()}
      </AppText>
    </TabScreen>
  );
}
