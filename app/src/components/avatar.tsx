import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme';

/** Initial on a tier-gradient ring. */
export function Avatar({ name, colors, size = 44 }: { name: string; colors: readonly [string, string]; size?: number }) {
  const c = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', padding: 2 }}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <View style={{ flex: 1, borderRadius: size / 2, backgroundColor: c.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' }}>
        <AppText variant="number" style={{ fontSize: size * 0.42, lineHeight: size * 0.5 }}>
          {(name.trim()[0] ?? 'K').toUpperCase()}
        </AppText>
      </View>
    </View>
  );
}
