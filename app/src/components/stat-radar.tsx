import { View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Polygon, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import { STAT_META, STATS } from '@/lib/progress';
import type { Stat } from '@/lib/plan/types';
import { STAT_COLORS, alpha, fonts, useTheme } from '@/theme';

/**
 * Six-axis stat hexagon. Values are normalised against the strongest stat (min scale
 * so a brand new player still sees a shape), labels sit outside each vertex.
 */
export function StatRadar({ levels, size = 300 }: { levels: Record<Stat, number>; size?: number }) {
  const c = useTheme();
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.32;
  const max = Math.max(6, ...STATS.map((s) => levels[s]));
  // Level 1 sits a quarter of the way out so a new player still sees a shape.
  const reach = (lv: number) => 0.25 + (0.75 * (lv - 1)) / (max - 1);
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / STATS.length;
  const point = (i: number, k: number) => [cx + Math.cos(angle(i)) * r * k, cy + Math.sin(angle(i)) * r * k] as const;

  const rings = [0.25, 0.5, 0.75, 1];
  const shape = STATS.map((s, i) => point(i, reach(levels[s])).join(',')).join(' ');

  return (
    <View style={{ alignItems: 'center' }} accessibilityLabel={STATS.map((s) => `${STAT_META[s].label} level ${levels[s]}`).join(', ')}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="radarFill" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.accentEnd} stopOpacity={0.55} />
            <Stop offset="1" stopColor={c.accentStart} stopOpacity={0.35} />
          </RadialGradient>
        </Defs>
        {rings.map((k) => (
          <Polygon key={k} points={STATS.map((_, i) => point(i, k).join(',')).join(' ')} fill="none" stroke={c.hairline} strokeWidth={1} />
        ))}
        {STATS.map((s, i) => {
          const [x, y] = point(i, 1);
          return <Line key={s} x1={cx} y1={cy} x2={x} y2={y} stroke={c.hairline} strokeWidth={1} />;
        })}
        <Polygon points={shape} fill="url(#radarFill)" stroke={c.accentEnd} strokeWidth={2} strokeLinejoin="round" />
        {STATS.map((s, i) => {
          const [x, y] = point(i, reach(levels[s]));
          return (
            <G key={s}>
              <Circle cx={x} cy={y} r={7} fill={alpha(STAT_COLORS[s], 0.25)} />
              <Circle cx={x} cy={y} r={3.5} fill={STAT_COLORS[s]} />
            </G>
          );
        })}
        {STATS.map((s, i) => {
          const [x, y] = point(i, 1.3);
          return (
            <G key={`l${s}`}>
              <SvgText x={x} y={y - 2} fill={c.onSurfaceVariant} fontSize={10.5} fontFamily={fonts.displayMedium} letterSpacing={1.2} textAnchor="middle">
                {STAT_META[s].label.toUpperCase()}
              </SvgText>
              <SvgText x={x} y={y + 14} fill={STAT_COLORS[s]} fontSize={14} fontFamily={fonts.display} textAnchor="middle">
                {`LV ${levels[s]}`}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
