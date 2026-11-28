import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { StatTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import { dayKey } from '@/lib/progress';
import { GLASS_ML, WATER_GLASSES, useWater } from '@/store/water';
import { alpha, radius, useTheme } from '@/theme';

/** Fuel's water tile: tap to add a 250 ml glass, long-press to take one back. Stored on this phone. */
export function WaterTile() {
  const c = useTheme();
  const glasses = useWater((s) => s.days[dayKey()] ?? 0);
  const add = useWater((s) => s.add);
  const removeOne = useWater((s) => s.removeOne);
  const litres = (glasses * GLASS_ML) / 1000;
  const hit = glasses >= WATER_GLASSES;

  return (
    <Pressable
      style={{ flex: 1 }}
      accessibilityRole="adjustable"
      accessibilityLabel={`Water, ${glasses} of ${WATER_GLASSES} glasses`}
      accessibilityHint="Tap to add a glass, long-press to remove one"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? add() : removeOne())}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        add();
      }}
      onLongPress={() => {
        if (!glasses) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        removeOne();
      }}>
      <StatTile
        label="Water"
        value={litres % 1 ? litres.toFixed(2).replace(/0$/, '') : `${litres}`}
        unit="/ 2 L"
        hint={hit ? 'Aim hit. Long-press to undo a glass' : 'Tap per 250 ml glass'}
        icon="water"
        color={c.secondary}>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {Array.from({ length: WATER_GLASSES }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 14, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center', backgroundColor: i < glasses ? c.secondary : alpha(c.secondary, 0.14) }}>
              {i < glasses && i === glasses - 1 ? <Icon name="water" size={10} color={c.onSecondary} /> : null}
            </View>
          ))}
        </View>
      </StatTile>
    </Pressable>
  );
}
