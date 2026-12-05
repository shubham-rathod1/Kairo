import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/**
 * A logged item that can be counted: Fuel's meals, Wealth's daily entries. Tap to edit, a small "− n +"
 * pill for how many (at 1 the minus is a bin), and swipe left for a red Delete. The screen shows Undo
 * after a delete. The same thing logged again that day counts here too (lib/repeat), never a second row.
 * `value` (an amount) shows before the pill; leave it out where the body already says it (Fuel).
 */
export function CountRow({
  icon,
  title,
  body,
  value,
  valueColor = 'onSurface',
  qty,
  unit,
  tint,
  divider,
  onPress,
  onAdd,
  onLess,
  onDelete,
}: {
  icon: IconName;
  title: string;
  body: string;
  value?: string;
  valueColor?: 'success' | 'onSurface';
  qty: number;
  /** What one of it is called for screen readers: "serving", "time". */
  unit: string;
  tint: string;
  divider?: boolean;
  onPress: () => void;
  onAdd: () => void;
  onLess: () => void;
  onDelete: () => void;
}) {
  const c = useTheme();
  const swipe = useRef<SwipeableMethods>(null);
  const tap = (f: () => void) => () => {
    Haptics.selectionAsync().catch(() => {});
    f();
  };
  const step = (icon: 'minus' | 'add' | 'delete', label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={tap(onPress)}
      android_ripple={{ color: c.ripple, borderless: true, radius: 16 }}
      style={({ pressed }) => ({ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Icon name={icon} size={icon === 'delete' ? 15 : 14} color={icon === 'delete' ? c.error : c.onSurface} />
    </Pressable>
  );
  return (
    <View style={{ borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
      <Swipeable
        ref={swipe}
        friction={2}
        rightThreshold={44}
        overshootRight={false}
        renderRightActions={() => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${title}`}
            onPress={() => {
              swipe.current?.close();
              onDelete();
            }}
            style={{ width: 92, alignItems: 'center', justifyContent: 'center', gap: space.xxs, backgroundColor: c.error }}>
            <Icon name="delete" size={20} color={c.onPhoto} />
            <AppText variant="label" style={{ color: c.onPhoto }}>
              Delete
            </AppText>
          </Pressable>
        )}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: space.md, backgroundColor: c.surfaceContainer }}>
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${value ?? body}`}
            accessibilityHint="Opens it to edit. Swipe left to delete"
            accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
            onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'delete' ? onDelete() : undefined)}
            android_ripple={{ color: c.ripple }}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.sm, minHeight: 68 }}>
            <IconTile icon={icon} color={tint} size={38} />
            <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
              <AppText variant="titleSmall" numberOfLines={1}>
                {title}
              </AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                {body}
              </AppText>
            </View>
            {value ? (
              <AppText variant="number" color={valueColor} numberOfLines={1} style={{ fontSize: 16, lineHeight: 20 }}>
                {value}
              </AppText>
            ) : null}
          </Pressable>
          <View
            accessibilityRole="adjustable"
            accessibilityLabel={`${title}, ${qty} ${unit}${qty === 1 ? '' : 's'}`}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? onAdd() : qty > 1 ? onLess() : onDelete())}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 2, padding: 2, borderRadius: radius.full, backgroundColor: c.surfaceContainerHighest }}>
            {qty > 1 ? step('minus', `One less ${title}`, onLess) : step('delete', `Delete ${title}`, onDelete)}
            <AppText variant="label" style={{ minWidth: 18, textAlign: 'center' }}>
              {qty}
            </AppText>
            {step('add', `One more ${title}`, onAdd)}
          </View>
        </View>
      </Swipeable>
    </View>
  );
}
