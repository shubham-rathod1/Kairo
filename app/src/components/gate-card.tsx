import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, RadialGradient, Stop } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { gateLine, type Gate } from '@/lib/hunt';
import { GATE, alpha, space, useTheme } from '@/theme';

let uid = 0;

/** The gate itself: a rift of stacked rings that dims as it breaks, a check once it falls. */
function Portal({ gate, size = 60 }: { gate: Gate; size?: number }) {
  const c = useTheme();
  const [id] = useState(() => `gate${++uid}`);
  const r = size / 2;
  const strength = 1 - gate.progress * 0.6;
  if (gate.cleared) {
    return (
      <View style={{ width: size, height: size, borderRadius: r, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c.success, 0.14), borderWidth: 1, borderColor: alpha(c.success, 0.3) }}>
        <Icon name="trophy" size={size * 0.48} color={c.success} />
      </View>
    );
  }
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={`${id}c`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={GATE[1]} stopOpacity={0.9 * strength} />
          <Stop offset="0.55" stopColor={GATE[0]} stopOpacity={0.35 * strength} />
          <Stop offset="1" stopColor={GATE[0]} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={GATE[0]} />
          <Stop offset="1" stopColor={GATE[1]} />
        </LinearGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r} fill={`url(#${id}c)`} />
      <Ellipse cx={r} cy={r} rx={r * 0.86} ry={r * 0.5} stroke={`url(#${id}s)`} strokeWidth={1.6} fill="none" opacity={0.9 * strength} transform={`rotate(-24 ${r} ${r})`} />
      <Ellipse cx={r} cy={r} rx={r * 0.62} ry={r * 0.82} stroke={`url(#${id}s)`} strokeWidth={1.2} fill="none" opacity={0.6 * strength} transform={`rotate(18 ${r} ${r})`} />
      <Circle cx={r} cy={r} r={r * 0.2} fill={alpha('#FFFFFF', 0.7 * strength)} />
    </Svg>
  );
}

/**
 * The weekly gate: a boss whose HP is the week's XP target. Every quest cleared this week hits it.
 * `past` shows last week's result instead.
 */
export function GateCard({ gate, past, onPress }: { gate: Gate; past?: boolean; onPress?: () => void }) {
  const c = useTheme();
  const eyebrow = past ? "Last week's gate" : gate.cleared ? 'Weekly gate · cleared' : `Weekly gate · ${gate.daysLeft} day${gate.daysLeft === 1 ? '' : 's'} left`;
  const body = (
    <Surface tint={alpha(gate.cleared ? c.success : GATE[0], 0.14)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <Portal gate={gate} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <AppText variant="labelSmall" style={{ color: gate.cleared ? c.success : GATE[0] }}>
            {eyebrow}
          </AppText>
          <AppText variant="title">{gate.name}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {gateLine(gate)}
          </AppText>
        </View>
        {onPress ? <Icon name="chevron" size={18} color={c.onSurfaceVariant} /> : null}
      </View>
      {gate.cleared ? null : (
        <View style={{ gap: space.xs, marginTop: space.lg }}>
          <XpBar progress={1 - gate.progress} height={8} colors={GATE} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              HP
            </AppText>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              {gate.left.toLocaleString()} / {gate.hp.toLocaleString()}
            </AppText>
          </View>
        </View>
      )}
    </Surface>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${gate.name}. ${gateLine(gate)}`} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {body}
    </Pressable>
  );
}
