import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { useStoreUpdate } from '@/lib/store-update';
import { space, useTheme } from '@/theme';

/**
 * Full screen in place of the app when this build is older than the server's minimum (a critical fix).
 * Nothing else is reachable until the phone has the new build; saved progress is untouched.
 */
export function UpdateGate() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const start = useStoreUpdate((s) => s.start);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: 32, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32, backgroundColor: c.background }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accentSoft }}>
        <Icon name="refresh" size={32} color={c.accentText} />
      </View>
      <AppText variant="headline" style={{ textAlign: 'center' }}>
        Update Kairo to keep going
      </AppText>
      <AppText color="onSurfaceVariant" style={{ textAlign: 'center' }}>
        This version needs an important update from Google Play. Your progress is saved and will be right here after.
      </AppText>
      <Button label="Update now" fullWidth onPress={() => void start()} />
    </View>
  );
}
