import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import type { NextMove } from '@/lib/next-move';
import { alpha, radius, space, useTheme } from '@/theme';

/** One compact row above Daily quests: the next thing to do, tap to do it. */
export function NextMoveCard({ move, onMarkDone }: { move: NextMove; onMarkDone: (questId: string) => void }) {
  const c = useTheme();
  const { action } = move;
  const tint = move.cleared ? c.success : c.primary;
  const short = !action ? null : 'questId' in action ? 'Done' : action.route === '/journal/new' ? 'Open' : 'Log';
  const run = !action ? undefined : () => ('questId' in action ? onMarkDone(action.questId) : router.push({ pathname: action.route, params: { from: 'quests' } }));

  return (
    <Pressable
      disabled={!run}
      onPress={run}
      accessibilityRole={run ? 'button' : undefined}
      accessibilityLabel={`Next move: ${move.title}. ${action?.label ?? ''}`}
      android_ripple={{ color: c.ripple }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: alpha(tint, 0.3),
        backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : alpha(tint, 0.1),
      })}>
      <IconTile icon={move.cleared ? 'checkCircle' : 'bolt'} color={tint} size={40} />
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="labelSmall" style={{ color: tint, fontSize: 10.5 }}>
          Next move
        </AppText>
        <AppText variant="titleSmall" numberOfLines={1}>
          {move.title}
        </AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
          {move.body}
        </AppText>
      </View>
      {short ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: space.md, paddingRight: space.sm, height: 32, borderRadius: radius.full, backgroundColor: tint }}>
          <AppText variant="label" style={{ color: c.onPrimary, fontSize: 13 }}>
            {short}
          </AppText>
          <Icon name="chevron" size={16} color={c.onPrimary} />
        </View>
      ) : null}
    </Pressable>
  );
}
