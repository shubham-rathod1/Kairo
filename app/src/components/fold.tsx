import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { moreLabel, PAGE } from '@/lib/list-view';
import { radius, space, useTheme } from '@/theme';

/** A folded group, e.g. "4 done · Show": one quiet row that opens and closes the rows under it. */
export function FoldRow({ label, count, open, onToggle, icon = 'checkCircle', color }: { label: string; count: number; open: boolean; onToggle: () => void; icon?: IconName; color?: string }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${count} ${label}, ${open ? 'hide' : 'show'}`}
      onPress={onToggle}
      android_ripple={{ color: c.ripple }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 52, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surfaceContainerLow, overflow: 'hidden' }}>
      <Icon name={icon} size={20} color={color ?? c.success} />
      <AppText variant="titleSmall" style={{ flex: 1 }}>
        {count} {label}
      </AppText>
      <AppText variant="label" color="onSurfaceVariant">
        {open ? 'Hide' : 'Show'}
      </AppText>
      <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
        <Icon name="expand" size={16} color={c.onSurfaceVariant} />
      </View>
    </Pressable>
  );
}

/** "Show all (n)" / "Show less" under a capped list. */
export function ShowAll({ hidden, expanded, onToggle }: { hidden: number; expanded: boolean; onToggle: () => void }) {
  if (!expanded && hidden <= 0) return null;
  return <Button label={expanded ? 'Show less' : `Show all (${hidden} more)`} variant="text" size="sm" icon={expanded ? undefined : 'expand'} onPress={onToggle} />;
}

/** "Show 10 more" under a paged list of logged rows; nothing when every row is shown. */
export function ShowMore({ total, shown, onMore }: { total: number; shown: number; onMore: () => void }) {
  const label = moreLabel(total, shown, PAGE);
  if (!label) return null;
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xs }}>
      <Button label={label} variant="text" size="sm" icon="expand" onPress={onMore} />
    </View>
  );
}
