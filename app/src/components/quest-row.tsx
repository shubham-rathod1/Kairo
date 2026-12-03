import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { daysLabel, isEveryDay } from '@/lib/quest-days';
import { questPicture } from '@/lib/quest-pictures';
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
  /** Long-press: the quest's menu (edit, remove). */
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
          accessibilityActions={onAlarm ? [{ name: 'longpress', label: 'Edit or remove' }] : undefined}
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
          <QuestThumb quest={quest} size={44} />
          <View style={{ flex: 1, gap: space.xxs + 1 }}>
            <AppText variant="titleSmall" color={done ? 'onSurfaceVariant' : 'onSurface'} numberOfLines={2} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>
              {quest.title}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 2 }}>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                {meta.label}
              </AppText>
              <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.outline }} />
              <AppText variant="bodySmall" color="tertiary" style={{ fontWeight: '700' }}>
                +{quest.xp} XP
              </AppText>
              {quest.cadence === 'daily' && !isEveryDay(quest.days) ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.outline }} />
                  <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                    {daysLabel(quest.days)}
                  </AppText>
                </View>
              ) : null}
              {alarm ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.outline, marginRight: space.sm - 3 }} />
                  <Icon name="clock" size={13} color={c.onSurfaceVariant} />
                  <AppText variant="bodySmall" color="onSurfaceVariant">
                    {alarm}
                  </AppText>
                </View>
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

/** A quest in edit mode: a drag grip, its title, edit and remove. No tick, so editing never changes XP. */
export function QuestEditRow({ quest, onRename, onRemove, handle }: { quest: ActiveQuest; onRename: () => void; onRemove: () => void; handle?: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: handle ? space.xs : space.md, minHeight: 64, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surfaceContainer }}>
      {handle}
      <QuestThumb quest={quest} size={36} />
      <AppText variant="titleSmall" numberOfLines={2} style={{ flex: 1 }}>
        {quest.title}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${quest.title}`}
        onPress={onRename}
        hitSlop={6}
        style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accentSoft, opacity: pressed ? 0.7 : 1 })}>
        <Icon name="edit" size={18} color={c.accentText} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${quest.title}`} onPress={onRemove} hitSlop={6} style={{ padding: space.sm, paddingRight: space.lg }}>
        <Icon name="delete" size={20} color={c.error} />
      </Pressable>
    </View>
  );
}

/** A quest's picture: its chosen photo or icon, else the photo for its stat. */
export function QuestThumb({ quest, size }: { quest: Pick<ActiveQuest, 'stat' | 'image'>; size: number }) {
  const c = useTheme();
  const pic = questPicture(quest);
  const r = size >= 44 ? radius.md : radius.sm;
  if (pic.kind === 'icon') {
    return (
      <View style={{ width: size, height: size, borderRadius: r, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accentSoft }}>
        <Icon name={pic.icon} size={Math.round(size * 0.55)} color={c.accentText} />
      </View>
    );
  }
  return <Image source={pic.source} contentFit="cover" style={{ width: size, height: size, borderRadius: r, borderWidth: 1, borderColor: c.outlineVariant }} accessibilityIgnoresInvertColors />;
}

/** "+ Add quest" as a dashed row, always at the end of a quest list, so adding never hides behind Edit. */
export function AddQuestRow({ onPress, label = 'Add quest', text = 'Add quest' }: { onPress: () => void; label?: string; text?: string }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.outlineVariant, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: pressed ? c.surfaceContainerHigh : 'transparent' })}>
      <Icon name="add" size={18} color={c.onSurface} />
      <AppText variant="label" style={{ fontWeight: '600' }}>
        {text}
      </AppText>
    </Pressable>
  );
}
