import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import type { IconName } from '@/components/icon';
import { space, useTheme } from '@/theme';

/** The empty state of a list of logged items. Logged items themselves use CountRow (components/count-row). */
export function EmptyRow({ text, icon = 'spark' }: { text: string; icon?: IconName }) {
  const c = useTheme();
  return (
    <View style={{ padding: space.xl, alignItems: 'center', gap: space.md }}>
      <IconTile icon={icon} color={c.outline} size={44} />
      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', maxWidth: 260 }}>
        {text}
      </AppText>
    </View>
  );
}
