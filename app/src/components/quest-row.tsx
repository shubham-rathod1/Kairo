import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { STAT_PHOTO } from '@/lib/photos';
import { STAT_META } from '@/lib/progress';
import type { ActiveQuest } from '@/store/game';
import { alpha, motion, radius, space, useTheme } from '@/theme';

/**
 * Quest card: photo thumbnail for the stat, title, stat + cadence, XP reward and a big round check.
 * Completed cards dim and the check fills gold, without a bounce. With onOpen the row body opens
 * that quest's logger (a chevron shows it) and only the check ticks it.
 */
export function QuestRow({
  quest,
  done,
  onToggle,
  onOpen,
  onAlarm,
  alarm,
}: {
  quest: ActiveQuest;
  done: boolean;
  onToggle: () => void;
  onOpen?: () => void;
  /** Long-press: the quest's menu (alarm, edit, remove). */
  onAlarm?: () => void;
  /** The alarm time, e.g. "21:00", when one is on. */
  alarm?: string;
  divider?: boolean;
}) {
  const c = useTheme();

  // "+N XP" floats up from the check when the quest is completed (by a tap or by a log), not on mount.
  const float = useSharedValue(0);
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current) {
      float.value = 0;
      float.value = withTiming(1, { duration: motion.slow + 300, easing: Easing.out(Easing.cubic) });
    }
    wasDone.current = done;
  }, [done, float]);

  const floatStyle = useAnimatedStyle(() => ({
    opacity: float.value === 0 ? 0 : float.value < 0.2 ? float.value * 5 : 1 - (float.value - 0.2) / 0.8,
    transform: [{ translateY: -22 * float.value }],
  }));
  const meta = STAT_META[quest.stat];
  const toggle = () => {
    if (done) Haptics.selectionAsync().catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onToggle();
  };

  return (
    <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.surfaceContainer }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole={onOpen ? 'button' : 'checkbox'}
          accessibilityState={onOpen ? undefined : { checked: done }}
          accessibilityLabel={onOpen ? `${quest.title}, ${quest.xp} XP. Opens the logger` : `${quest.title}, ${quest.xp} XP`}
          onPress={onOpen ?? toggle}
          onLongPress={onAlarm}
          accessibilityActions={onAlarm ? [{ name: 'longpress', label: 'Alarm, edit or remove' }] : undefined}
          onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'longpress' ? onAlarm?.() : undefined)}
          android_ripple={{ color: alpha(c.onSurface, 0.08) }}
          style={({ pressed }) => ({
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.lg,
            padding: space.lg,
            paddingRight: space.sm,
            minHeight: 76,
            backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : 'transparent',
          })}>
          <Image source={STAT_PHOTO[quest.stat]} contentFit="cover" style={{ width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: c.outlineVariant }} accessibilityIgnoresInvertColors />
          <View style={{ flex: 1, gap: space.xxs + 1 }}>
            <AppText variant="titleSmall" color={done ? 'onSurfaceVariant' : 'onSurface'} numberOfLines={2} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>
              {quest.title}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                {meta.label}
              </AppText>
              <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.outline }} />
              <AppText variant="bodySmall" color="tertiary" style={{ fontWeight: '700' }}>
                +{quest.xp} XP
              </AppText>
              {alarm ? (
                <>
                  <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.outline }} />
                  <Icon name="schedule" size={12} color={c.onSurfaceVariant} />
                  <AppText variant="bodySmall" color="onSurfaceVariant">
                    {alarm}
                  </AppText>
                </>
              ) : null}
            </View>
          </View>
          {onOpen ? <Icon name="chevron" size={20} color={c.outline} /> : null}
        </Pressable>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`Mark ${quest.title} ${done ? 'not done' : 'done'}`}
          onPress={toggle}
          hitSlop={8}
          style={{ paddingLeft: space.xs, paddingRight: space.lg, alignSelf: 'stretch', justifyContent: 'center' }}>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: done ? c.accent : 'transparent',
              borderWidth: done ? 0 : 2,
              borderColor: c.outlineVariant,
            }}>
            {done ? <Icon name="check" size={17} color={c.onAccent} /> : null}
          </View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: space.sm, top: 26, alignItems: 'center' }, floatStyle]}>
            <AppText variant="labelSmall" color="tertiary" style={{ letterSpacing: 0.4 }}>
              +{quest.xp} XP
            </AppText>
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}

/** A quest in edit mode: its title with rename and remove. No tick, so editing never changes XP. */
export function QuestEditRow({ quest, onRename, onRemove }: { quest: ActiveQuest; onRename: () => void; onRemove: () => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.md, minHeight: 64, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surfaceContainer }}>
      <Image source={STAT_PHOTO[quest.stat]} contentFit="cover" style={{ width: 36, height: 36, borderRadius: radius.sm }} accessibilityIgnoresInvertColors />
      <AppText variant="titleSmall" numberOfLines={2} style={{ flex: 1 }}>
        {quest.title}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`Rename ${quest.title}`} onPress={onRename} hitSlop={6} style={{ padding: space.sm }}>
        <Icon name="edit" size={20} color={c.onSurfaceVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${quest.title}`} onPress={onRemove} hitSlop={6} style={{ padding: space.sm, paddingRight: space.lg }}>
        <Icon name="delete" size={20} color={c.error} />
      </Pressable>
    </View>
  );
}
