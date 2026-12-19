import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IconTile, Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Surface } from '@/components/section';
import { loadPlans, loadRenewal, manageSubscriptionUrl, storeAvailable, trialDaysLeft, useBilling, type Plan } from '@/lib/billing';
import { proStatusLine, type Renewal } from '@/lib/purchase-result';
import { alpha, radius, space, useTheme } from '@/theme';

const PERKS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'send', title: 'Chat with Kairo every day', body: '10 messages a day about your own training, food, money and habits (free: 3 a week)' },
  { icon: 'book', title: 'Kairo reads your day', body: 'A summary, your mood and what to try tomorrow after every log' },
  { icon: 'spark', title: 'Quest ideas made for you', body: 'Small daily quests from what you actually said' },
  { icon: 'refresh', title: 'Plans that keep up', body: 'Rebuild your training, diet and money plan with AI anytime' },
  { icon: 'wallet', title: 'Personal spending tips', body: 'Kairo reads your month and shows where to save' },
];

/** Kairo Pro: what AI adds, the plans from the store, buy and restore. */
export default function ProScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const access = useBilling((s) => s.access);
  const refresh = useBilling((s) => s.refresh);
  const buy = useBilling((s) => s.buy);
  const restore = useBilling((s) => s.restore);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [renewal, setRenewal] = useState<Renewal | null>(null);

  useEffect(() => {
    void refresh();
    loadPlans()
      .then((p) => {
        setPlans(p);
        setPicked(p.find((x) => x.period === 'year')?.id ?? p[0]?.id ?? null);
      })
      .catch(() => setPlans([]));
  }, [refresh]);

  const days = trialDaysLeft(access);
  const isPro = access?.tier === 'pro';
  const storeName = process.env.EXPO_OS === 'ios' ? 'the App Store' : 'Google Play';

  // Cancelled or a failed payment: the store knows before our server does, so ask it for the line under the title.
  useEffect(() => {
    if (isPro && access?.store) void loadRenewal().then(setRenewal);
  }, [isPro, access?.store]);
  const plan = plans?.find((p) => p.id === picked) ?? null;
  const monthly = plans?.find((p) => p.period === 'month');

  const onBuy = async () => {
    if (!plan) return;
    setBusy('buy');
    setNote(null);
    try {
      const r = await buy(plan);
      if (r === 'ok') router.back();
      else if (r === 'pending') setNote('Your payment is being processed. Pro turns on by itself as soon as Google Play confirms it, even if you close the app.');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'The purchase did not go through. You have not been charged.');
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    setBusy('restore');
    setNote(null);
    try {
      const a = await restore();
      setNote(a?.tier === 'pro' ? 'Pro is back on.' : 'No active Kairo Pro subscription was found for this store account.');
    } catch {
      setNote("Couldn't reach the store. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  };

  const onManage = async () => {
    const url = await manageSubscriptionUrl();
    await Linking.openURL(url).catch(() => WebBrowser.openBrowserAsync(url));
  };

  const terms = plan
    ? `${plan.price} ${plan.period === 'year' ? 'a year' : plan.period === 'month' ? 'a month' : ''}, billed through Google Play. Renews automatically until you cancel. Cancel anytime in Google Play subscriptions, at least a day before renewal.`
    : 'Renews automatically. Cancel anytime in Google Play subscriptions.';

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xl, paddingBottom: space.xxl }}>
        <View style={{ gap: space.md }}>
          {isPro ? (
            renewal?.billingIssue ? (
              <Pill label="Payment problem" color={c.error} icon="schedule" />
            ) : renewal && !renewal.willRenew ? (
              <Pill label="Pro · cancelled" color={c.tertiary} icon="schedule" />
            ) : (
              <Pill label="Pro active" color={c.success} icon="checkCircle" />
            )
          ) : days !== null ? <Pill label={`Trial · ${days} day${days === 1 ? '' : 's'} left`} color={c.tertiary} icon="schedule" /> : null}
          <AppText variant="headline" style={{ fontSize: 30, lineHeight: 36 }}>
            {isPro ? 'You have Kairo Pro' : 'Level up with Kairo Pro'}
          </AppText>
          <AppText color="onSurfaceVariant">
            {isPro
              ? proStatusLine(renewal, access?.proUntil ? new Date(access.proUntil).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) : null, storeName)
              : days !== null
                ? 'Your free AI trial is running. Keep everything after it ends:'
                : 'Your free AI trial has ended. Quests, logs and your plan stay free forever. Pro brings the AI back:'}
          </AppText>
        </View>

        <Surface padded={false}>
          {PERKS.map((p, i) => (
            <View key={p.title} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
              <IconTile icon={p.icon} color={c.primary} size={36} />
              <View style={{ flex: 1, gap: space.xxs }}>
                <AppText variant="titleSmall">{p.title}</AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {p.body}
                </AppText>
              </View>
            </View>
          ))}
        </Surface>

        {isPro ? null : !storeAvailable || plans?.length === 0 ? (
          <Surface>
            <AppText color="onSurfaceVariant">Subscriptions open soon in this version of the app. Your trial and everything free keeps working.</AppText>
          </Surface>
        ) : plans === null ? (
          <ActivityIndicator color={c.primary} />
        ) : (
          <View style={{ gap: space.sm }}>
            {plans.map((p) => {
              const on = p.id === picked;
              const save = p.period === 'year' && monthly ? savingPct(p, monthly) : null;
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setPicked(p.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    padding: space.lg,
                    borderRadius: radius.lg,
                    borderWidth: on ? 2 : 1,
                    borderColor: on ? c.primary : c.hairline,
                    backgroundColor: on ? alpha(c.primary, 0.08) : c.surfaceContainer,
                  }}>
                  <Icon name={on ? 'checkCircle' : 'circle'} size={24} color={on ? c.primary : c.outline} />
                  <View style={{ flex: 1, gap: space.xxs }}>
                    <AppText variant="titleSmall">{p.title}</AppText>
                    {p.perMonth ? (
                      <AppText variant="bodySmall" color="onSurfaceVariant">
                        {p.perMonth} a month
                      </AppText>
                    ) : null}
                  </View>
                  {save ? <Pill label={`Save ${save}%`} color={c.success} /> : null}
                  <AppText variant="number" style={{ fontSize: 18 }}>
                    {p.price}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        )}

        {note ? (
          <AppText variant="bodySmall" color="onSurfaceVariant" accessibilityLiveRegion="polite">
            {note}
          </AppText>
        ) : null}
      </ScrollView>

      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.sm }}>
        {isPro ? (
          <>
            <Button label="Done" onPress={() => router.back()} fullWidth />
            {access?.store ? <Button label={renewal?.billingIssue ? 'Fix payment' : renewal && !renewal.willRenew ? 'Turn renewal back on' : 'Manage subscription'} variant="text" size="sm" onPress={() => void onManage()} /> : null}
          </>
        ) : (
          <Button label={plan ? `Get Pro · ${plan.price}` : 'Get Pro'} onPress={onBuy} disabled={!plan || busy !== null} loading={busy === 'buy'} fullWidth />
        )}
        {storeAvailable && !isPro ? (
          <View style={{ alignItems: 'center', gap: space.xs }}>
            <Button label="Restore purchases" variant="text" size="sm" onPress={onRestore} loading={busy === 'restore'} disabled={busy !== null} />
            <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
              {process.env.EXPO_OS === 'ios' ? terms.replaceAll('Google Play', 'the App Store') : terms}
            </AppText>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <Button label="Terms" variant="text" size="sm" onPress={() => router.push('/legal/terms')} />
          <Button label="Privacy" variant="text" size="sm" onPress={() => router.push('/legal/privacy')} />
        </View>
      </View>
    </View>
  );
}

function savingPct(year: Plan, month: Plan): number | null {
  const y = year.pkg.product.price;
  const m = month.pkg.product.price * 12;
  if (!y || !m || y >= m) return null;
  return Math.round((1 - y / m) * 100);
}
