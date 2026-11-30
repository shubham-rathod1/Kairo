import { router } from 'expo-router';

import { Button } from '@/components/button';

/** Opens the Kairo chat. */
export function ChatButton() {
  return <Button label="Chat with Kairo" icon="spark" size="sm" variant="tonal" onPress={() => router.push('/chat')} />;
}
