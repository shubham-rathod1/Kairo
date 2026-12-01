import * as Haptics from 'expo-haptics';
import { Fragment, useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { useTheme } from '@/theme';

/**
 * A short list the user reorders by dragging a handle. Rows keep their natural height; while one row
 * moves, the rows it passes slide out of its way, and on release the new order goes to onReorder.
 * Not virtualised: meant for lists of tens of rows (quests, saved items on one tab).
 */
export function SortableList<T>({
  items,
  keyOf,
  renderItem,
  onReorder,
  gap = 8,
  enabled = true,
}: {
  items: T[];
  keyOf: (item: T) => string;
  /** `handle` is the drag grip; place it inside the row. Null when sorting is off. */
  renderItem: (item: T, handle: ReactNode) => ReactNode;
  onReorder: (keys: string[]) => void;
  gap?: number;
  enabled?: boolean;
}) {
  const heights = useSharedValue<number[]>([]);
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const drag = useSharedValue(0);
  const keys = items.map(keyOf);

  // A new order (or new items) has rendered: the rows already sit in their places.
  const signature = keys.join('|');
  useEffect(() => {
    active.set(-1);
    target.set(-1);
    drag.set(0);
  }, [signature, active, target, drag]);

  const commit = (from: number, to: number) => {
    if (from === to) {
      active.set(-1);
      drag.set(0);
      return;
    }
    const next = [...keys];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    onReorder(next);
  };
  const buzz = () => {
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <View style={{ gap }}>
      {items.map((item, index) => (
        <Row
          key={keys[index]}
          index={index}
          count={items.length}
          gap={gap}
          heights={heights}
          active={active}
          target={target}
          drag={drag}
          enabled={enabled}
          onCommit={commit}
          onStart={buzz}
          render={(handle) => <Fragment>{renderItem(item, handle)}</Fragment>}
        />
      ))}
    </View>
  );
}

type Shared<V> = ReturnType<typeof useSharedValue<V>>;

function Row({
  index,
  count,
  gap,
  heights,
  active,
  target,
  drag,
  enabled,
  onCommit,
  onStart,
  render,
}: {
  index: number;
  count: number;
  gap: number;
  heights: Shared<number[]>;
  active: Shared<number>;
  target: Shared<number>;
  drag: Shared<number>;
  enabled: boolean;
  onCommit: (from: number, to: number) => void;
  onStart: () => void;
  render: (handle: ReactNode) => ReactNode;
}) {
  const c = useTheme();

  const pan = Gesture.Pan()
    .enabled(enabled)
    .minDistance(0)
    .onStart(() => {
      active.set(index);
      target.set(index);
      drag.set(0);
      scheduleOnRN(onStart);
    })
    .onUpdate((e) => {
      const h = heights.get();
      // Keep the row inside the list.
      let top = 0;
      for (let i = 0; i < index; i++) top += (h[i] ?? 0) + gap;
      let total = 0;
      for (let i = 0; i < count; i++) total += (h[i] ?? 0) + (i ? gap : 0);
      const mine = h[index] ?? 0;
      const dy = Math.max(-top, Math.min(total - mine - top, e.translationY));
      drag.set(dy);
      // The new slot: how many other rows have their middle above this row's middle.
      const mid = top + dy + mine / 2;
      let t = 0;
      let y = 0;
      for (let i = 0; i < count; i++) {
        const hi = h[i] ?? 0;
        if (i !== index && y + hi / 2 < mid) t++;
        y += hi + gap;
      }
      if (t !== target.get()) {
        target.set(t);
        scheduleOnRN(onStart);
      }
    })
    .onEnd(() => {
      // Glide into the slot, then hand the new order over.
      const h = heights.get();
      const a = index;
      const t = target.get();
      let shift = 0;
      if (t > a) for (let i = a + 1; i <= t; i++) shift += (h[i] ?? 0) + gap;
      else for (let i = t; i < a; i++) shift -= (h[i] ?? 0) + gap;
      drag.set(
        withTiming(shift, { duration: 120 }, (done) => {
          if (done) scheduleOnRN(onCommit, a, t);
        }),
      );
    })
    .onFinalize((_, success) => {
      if (!success && active.get() === index) {
        active.set(-1);
        drag.set(0);
      }
    });

  const style = useAnimatedStyle(() => {
    const a = active.get();
    if (a === -1) return { transform: [{ translateY: 0 }], zIndex: 0, opacity: 1 };
    if (a === index) return { transform: [{ translateY: drag.get() }], zIndex: 10, opacity: 0.96 };
    const t = target.get();
    const h = (heights.get()[a] ?? 0) + gap;
    const y = a < t && index > a && index <= t ? -h : a > t && index < a && index >= t ? h : 0;
    return { transform: [{ translateY: withTiming(y, { duration: 140 }) }], zIndex: 0, opacity: 1 };
  });

  const handle = enabled ? (
    <GestureDetector gesture={pan}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel="Drag to reorder" hitSlop={8} style={{ width: 32, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="drag" size={20} color={c.onSurfaceVariant} />
      </View>
    </GestureDetector>
  ) : null;

  return (
    <Animated.View
      style={style}
      onLayout={(e) => {
        const height = e.nativeEvent.layout.height;
        heights.modify((h) => {
          'worklet';
          h[index] = height;
          return h;
        });
      }}>
      {render(handle)}
    </Animated.View>
  );
}
