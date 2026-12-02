import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { LEGAL, type LegalDoc } from '@/lib/legal';
import { space, useTheme } from '@/theme';

/** Privacy policy, terms and the deletion page, readable signed in or out (same text as the web pages). */
export default function LegalScreen() {
  const c = useTheme();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const page = LEGAL[(doc as LegalDoc) in LEGAL ? (doc as LegalDoc) : 'privacy'];
  return (
    <>
      <Stack.Screen options={{ title: page.title }} />
      <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.xl, paddingBottom: space.xxxl, gap: space.xl }} contentInsetAdjustmentBehavior="automatic">
        {page.sections.map((s, i) => (
          <View key={i} style={{ gap: space.sm }}>
            {s.heading ? <AppText variant="title">{s.heading}</AppText> : null}
            {s.paragraphs.map((p) => (
              <AppText key={p} variant="body" color={s.heading ? 'onSurface' : 'onSurfaceVariant'}>
                {p}
              </AppText>
            ))}
          </View>
        ))}
      </ScrollView>
    </>
  );
}
