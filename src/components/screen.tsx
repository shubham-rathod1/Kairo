import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing } from '@/constants/theme';
import { usePalette } from '@/lib/use-palette';

export function Screen({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  const c = usePalette();
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ title, body, accent }: { title: string; body: string; accent?: string }) {
  const c = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: accent ?? c.border }]}>
      <Text style={[styles.cardTitle, { color: c.text }]}>{title}</Text>
      <Text style={{ color: c.textSecondary }}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: 120 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: 0.5 },
  subtitle: { fontSize: 15, marginTop: -Spacing.sm },
  card: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  cardTitle: { fontSize: 17, fontWeight: '700' },
});
