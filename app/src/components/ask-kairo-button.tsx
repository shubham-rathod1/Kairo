import { router } from 'expo-router';

import { Button } from '@/components/button';
import type { AskTopic } from '@/lib/ask';

/** Opens the Ask Kairo sheet for this tab. */
export function AskKairoButton({ topic }: { topic: AskTopic }) {
  return <Button label="Ask Kairo" icon="spark" size="sm" variant="tonal" onPress={() => router.push({ pathname: '/ask', params: { topic } })} />;
}
