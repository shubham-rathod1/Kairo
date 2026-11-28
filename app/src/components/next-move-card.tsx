import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Surface } from '@/components/section';
import type { NextMove } from '@/lib/next-move';
import { alpha, space, useTheme } from '@/theme';

/** Top of Quests: the one thing to do next, with a single button. */
export function NextMoveCard({ move, onMarkDone }: { move: NextMove; onMarkDone: (questId: string) => void }) {
  const c = useTheme();
  const { action } = move;
  const tint = move.cleared ? c.success : c.primary;

  return (
    <Surface tint={alpha(tint, 0.12)}>
      <View style={{ gap: space.md }}>
        <Pill label="Next move" color={tint} icon={move.cleared ? 'checkCircle' : 'bolt'} />
        <View style={{ gap: space.xs }}>
          <AppText variant="headline" numberOfLines={2} style={{ fontSize: 22, lineHeight: 28 }}>
            {move.title}
          </AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {move.body}
          </AppText>
        </View>
        {action ? (
          <Button
            label={action.label}
            icon={'questId' in action ? 'check' : 'forward'}
            fullWidth
            onPress={() => ('questId' in action ? onMarkDone(action.questId) : router.push({ pathname: action.route, params: { from: 'quests' } }))}
          />
        ) : null}
      </View>
    </Surface>
  );
}
