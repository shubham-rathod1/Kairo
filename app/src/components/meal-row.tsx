import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/**
 * A meal on Fuel: tap to edit, a small "− n +" pill for servings (at 1 the minus is a bin), and swipe
 * left for a red Delete. Deleting shows Undo (see Fuel).
 */
export function MealRow({ title, body, value, qty, tint, divider, onPress, onAdd, onLess, onDelete }: { title: string; body: string; value: string; qty: number; tint: string; divider?: boolean; onPress: () => void; onAdd: () => void; onLess: () => void; onDelete: () => void }) {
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
            accessibilityLabel={`${title}, ${value}`}
            accessibilityHint="Opens it to edit. Swipe left to delete"
            accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
            onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'delete' ? onDelete() : undefined)}
            android_ripple={{ color: c.ripple }}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.sm, minHeight: 68 }}>
            <IconTile icon="fuel" color={tint} size={38} />
            <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
              <AppText variant="titleSmall" numberOfLines={1}>
                {title}
              </AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                {body}
              </AppText>
            </View>
          </Pressable>
          <View
            accessibilityRole="adjustable"
            accessibilityLabel={`${title}, ${qty} serving${qty === 1 ? '' : 's'}`}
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
