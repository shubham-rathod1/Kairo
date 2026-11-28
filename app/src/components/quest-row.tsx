import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import { STAT_META } from '@/lib/progress';
import type { ActiveQuest } from '@/store/game';
import { INK, STAT_COLORS, alpha, motion, radius, space, useTheme } from '@/theme';

/**
 * Quest card: stat-coloured tile, title, stat + cadence, XP reward and a big round check.
 * Completed cards dim, the check fills with the stat colour and pops. With onOpen the row body opens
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
  const pop = useSharedValue(1);
  const color = STAT_COLORS[quest.stat];

  // "+N XP" floats up from the check when the quest is completed (by a tap or by a log), not on mount.
  const float = useSharedValue(0);
  const wasDone = useRef(done);
  useEffect(() => {
    if (done) pop.value = withSequence(withSpring(1.2, { damping: 7 }), withSpring(1));
    if (done && !wasDone.current) {
      float.value = 0;
      float.value = withTiming(1, { duration: motion.slow + 300, easing: Easing.out(Easing.cubic) });
    }
    wasDone.current = done;
  }, [done, pop, float]);

  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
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
    <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 1, borderColor: done ? alpha(color, 0.25) : c.hairline, backgroundColor: c.surfaceContainer }}>
      {done ? <LinearGradient pointerEvents="none" colors={[alpha(color, 0.14), 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole={onOpen ? 'button' : 'checkbox'}
          accessibilityState={onOpen ? undefined : { checked: done }}
          accessibilityLabel={onOpen ? `${quest.title}, ${quest.xp} XP. Opens the logger` : `${quest.title}, ${quest.xp} XP`}
          onPress={onOpen ?? toggle}
          onLongPress={onAlarm}
          accessibilityActions={onAlarm ? [{ name: 'longpress', label: 'Alarm, edit or remove' }] : undefined}
          onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'longpress' ? onAlarm?.() : undefined)}
          android_ripple={{ color: alpha(color, 0.18) }}
          style={({ pressed }) => ({
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            padding: space.md,
            paddingRight: space.sm,
            minHeight: 72,
            backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : 'transparent',
          })}>
          <IconTile icon={meta.icon} color={color} size={44} />
          <View style={{ flex: 1, gap: space.xxs + 1 }}>
            <AppText variant="titleSmall" color={done ? 'onSurfaceVariant' : 'onSurface'} numberOfLines={2} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>
              {quest.title}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <AppText variant="bodySmall" style={{ color, fontWeight: '600' }}>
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
          <Animated.View style={checkStyle}>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: done ? color : 'transparent',
                borderWidth: done ? 0 : 2,
                borderColor: c.outline,
              }}>
              {done ? <Icon name="check" size={20} color={INK} /> : null}
            </View>
          </Animated.View>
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
  const color = STAT_COLORS[quest.stat];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.md, minHeight: 60, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surfaceContainer }}>
      <IconTile icon={STAT_META[quest.stat].icon} color={color} size={36} />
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
