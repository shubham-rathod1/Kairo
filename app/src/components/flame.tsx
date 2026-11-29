import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import type { Flame as FlameInfo, FlameState } from '@/lib/hunt';
import { FLAME, alpha, space } from '@/theme';

let uid = 0;

const OUTER = 'M12 1.5c1 6 7 9 7 17.5a7 7 0 0 1-14 0c0-4 2-6.2 3.6-8.2.3 2.6 1.4 4.1 2.9 4.6C10.2 11 10.6 6.4 12 1.5Z';
const CORE = 'M12 15.5c.6 2.6 3.6 3.6 3.6 6.6a3.6 3.6 0 0 1-7.2 0c0-2 1.2-3.1 2-4.1.2 1.2.8 1.9 1.5 2.1-.2-1.6-.3-3.1.1-4.6Z';

/**
 * The streak as a fire: big and bright when fed today, low embers when today is still open,
 * a grey outline when it went out. Flickers gently while it burns.
 */
export function FlameMark({ state, heat, size = 28 }: { state: FlameState; heat: number; size?: number }) {
  const [id] = useState(() => `flame${++uid}`);
  const [outer, core] = FLAME[state];
  const burning = state !== 'cold';
  const flicker = useSharedValue(1);

  useEffect(() => {
    if (!burning) return;
    const amp = state === 'embers' ? 0.03 : 0.07;
    flicker.value = withRepeat(
      withSequence(withTiming(1 + amp, { duration: 520, easing: Easing.inOut(Easing.quad) }), withTiming(1 - amp / 2, { duration: 640, easing: Easing.inOut(Easing.quad) })),
      -1,
      true,
    );
    return () => cancelAnimation(flicker);
  }, [burning, state, flicker]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (size * (1 - flicker.value)) / 2 }, { scaleY: flicker.value }] }));
  // Embers draw smaller; a blazing flame fills its box.
  const scale = burning ? 0.62 + 0.38 * Math.max(0, Math.min(1, heat)) : 0.8;

  return (
    <View style={{ width: size, height: size * 1.1, alignItems: 'center', justifyContent: 'flex-end' }}>
      {burning ? (
        <Svg width={size * 1.6} height={size * 1.6} style={{ position: 'absolute', left: -size * 0.3, top: -size * 0.2 }}>
          <Defs>
            <RadialGradient id={`${id}g`} cx="50%" cy="58%" r="50%">
              <Stop offset="0" stopColor={core} stopOpacity={0.35 * Math.max(0.4, heat)} />
              <Stop offset="1" stopColor={outer} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={size * 0.8} cy={size * 0.9} r={size * 0.8} fill={`url(#${id}g)`} />
        </Svg>
      ) : null}
      <Animated.View style={[{ width: size * scale, height: size * scale * (26.5 / 24) }, style]}>
        <Svg width="100%" height="100%" viewBox="0 0 24 26.5">
          <Defs>
            <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor={core} />
              <Stop offset="1" stopColor={outer} />
            </LinearGradient>
          </Defs>
          {burning ? (
            <>
              <Path d={OUTER} fill={`url(#${id})`} />
              <Path d={CORE} fill={alpha('#FFFFFF', state === 'embers' ? 0.25 : 0.55)} />
            </>
          ) : (
            <Path d={OUTER} fill="none" stroke={outer} strokeWidth={1.6} strokeDasharray="2.5 2" />
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Flame with its label and, when it needs feeding, the nudge underneath. */
export function FlameLine({ flame }: { flame: FlameInfo }) {
  const [outer, core] = FLAME[flame.state];
  const tone = flame.state === 'cold' ? outer : core;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessibilityLabel={`${flame.label}. ${flame.hint}`}>
      <FlameMark state={flame.state} heat={flame.heat} size={26} />
      <View style={{ flex: 1 }}>
        <AppText variant="label" style={{ color: tone }}>
          {flame.label}
        </AppText>
        {flame.state === 'embers' || flame.state === 'cold' ? (
          <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={2}>
            {flame.hint}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
