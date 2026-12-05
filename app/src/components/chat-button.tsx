import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { radius, useTheme } from '@/theme';

/** Opens the Kairo chat. */
export function ChatButton() {
  return <Button label="Chat with Kairo" icon="spark" size="sm" variant="tonal" onPress={() => router.push('/chat')} />;
}

/** A round 48 pt icon button for a tab's title row (chat, history). */
export function HeaderIconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: c.ripple, borderless: true }}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : c.surfaceContainer,
      })}>
      <Icon name={icon} size={22} color={c.primary} />
    </Pressable>
  );
}

/** Header version: a round 48 pt spark button, so the chat sits beside the avatar instead of taking a row. */
export function ChatIconButton() {
  return <HeaderIconButton icon="spark" label="Chat with Kairo" onPress={() => router.push('/chat')} />;
}
