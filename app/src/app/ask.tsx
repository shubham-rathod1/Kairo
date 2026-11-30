import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile, Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { ApiError } from '@/lib/api';
import { ASK_MAX_CHARS, STARTERS, askKairo, type AskQuota, type AskReply, type AskTopic } from '@/lib/ask';
import { useBilling } from '@/lib/billing';
import { useGame } from '@/store/game';
import { useMonthMoney } from '@/store/month-money';
import { alpha, radius, space, useTheme } from '@/theme';

/** Plain words for why Ask Kairo could not answer. Never model text. */
function unavailableText(reason: string): string {
  if (reason === 'subscription') return 'Ask Kairo is part of Kairo Pro.';
  if (reason === 'quota') return "That's today's questions. You get more tomorrow.";
  if (reason === 'budget' || reason === 'no-key' || reason === 'off') return 'Ask Kairo is resting right now. Try again later.';
  return "Kairo couldn't answer that one. Try asking it a different way.";
}

/**
 * Ask Kairo: one short question about the user's own training, food, money or habits. Not a chat:
 * no history, one question in, one short answer out, and anything else gets a fixed "I can only help with…".
 */
export default function AskScreen() {
  const c = useTheme();
  const params = useLocalSearchParams<{ topic?: string }>();
  const topic: AskTopic = params.topic === 'train' || params.topic === 'wealth' ? params.topic : 'fuel';
  const profile = useGame((s) => s.profile);
  const m = useMonthMoney();
  const tier = useBilling((s) => s.access?.tier);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [reply, setReply] = useState<AskReply | null>(null);
  const [asked, setAsked] = useState('');
  const [quota, setQuota] = useState<AskQuota | null>(null);

  const q = question.trim();
  const canAsk = q.length >= 3 && q.length <= ASK_MAX_CHARS && !busy && tier !== 'free' && quota?.remaining !== 0;

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const spending =
        topic === 'wealth' && m && profile
          ? { month: m.month, currency: profile.currency, income: Math.round(profile.monthlyIncome * m.share) + m.extraIncome, saveTarget: m.saveThisMonth, txns: m.inMonth }
          : undefined;
      const r = await askKairo(topic, q, spending);
      setReply(r.reply);
      setAsked(q);
      setQuota(r.quota);
      setQuestion('');
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? 'Slow down a little. Try again in a minute.' : e instanceof ApiError ? e.message : "Couldn't reach Kairo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const left = quota ? `${quota.remaining} of ${quota.limit} questions left today` : null;

  return (
    <FormScreen
      title="Ask Kairo"
      body="One quick question about your own training, food, money or habits. Kairo answers from your plan and does not chat about anything else."
      cta="Ask"
      canSubmit={canAsk}
      onSubmit={submit}
      loading={busy}
      error={error}
      footer={
        <View style={{ gap: space.lg }}>
          {reply ? <ReplyCard reply={reply} asked={asked} /> : null}
          {tier === 'free' ? (
            <Surface tint={alpha(c.primary, 0.1)}>
              <View style={{ gap: space.md }}>
                <AppText>Ask Kairo is part of Kairo Pro.</AppText>
                <Button label="See Kairo Pro" icon="spark" size="sm" onPress={() => router.push('/pro')} />
              </View>
            </Surface>
          ) : null}
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {left ? `${left}. ` : ''}General guidance, not medical or financial advice.
          </AppText>
        </View>
      }>
      <View style={{ backgroundColor: c.surfaceContainer, borderRadius: radius.md, borderWidth: 1, borderColor: c.hairline, padding: space.lg }}>
        <TextInput
          value={question}
          onChangeText={(t) => (setQuestion(t), setError(undefined))}
          multiline
          maxLength={ASK_MAX_CHARS}
          autoFocus
          placeholder={STARTERS[topic][0]}
          placeholderTextColor={c.onSurfaceVariant}
          textAlignVertical="top"
          accessibilityLabel="Your question"
          style={{ color: c.onSurface, fontSize: 16, lineHeight: 24, minHeight: 72 }}
        />
        <AppText variant="labelSmall" color="onSurfaceVariant" style={{ alignSelf: 'flex-end' }}>
          {question.length}/{ASK_MAX_CHARS}
        </AppText>
      </View>
      <ChipGroup>
        {STARTERS[topic].map((s) => (
          <Chip key={s} label={s} selected={question === s} onPress={() => setQuestion(s)} />
        ))}
      </ChipGroup>
    </FormScreen>
  );
}

function ReplyCard({ reply, asked }: { reply: AskReply; asked: string }) {
  const c = useTheme();
  if (reply.status === 'support') {
    return (
      <Surface tint={alpha(c.secondary, 0.16)}>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconTile icon="support" color={c.secondary} size={40} />
            <AppText variant="title" style={{ flex: 1 }}>
              You don’t have to carry this alone
            </AppText>
          </View>
          <AppText>Talking to someone can help, right now. Tele-MANAS is free, confidential and open 24 hours, in English, Hindi and other languages.</AppText>
          <Button label="Call Tele-MANAS 14416" icon="call" onPress={() => Linking.openURL('tel:14416')} />
          <AppText variant="bodySmall" color="onSurfaceVariant">
            If you are in danger right now, call 112. Outside India, call your local emergency number.
          </AppText>
        </View>
      </Surface>
    );
  }
  const text = reply.status === 'unavailable' ? unavailableText(reply.reason) : reply.answer;
  return (
    <Surface tint={alpha(c.primary, 0.08)}>
      <View style={{ gap: space.md }}>
        <AppText variant="bodySmall" color="onSurfaceVariant">
          “{asked}”
        </AppText>
        {reply.status === 'answer' ? <Pill label="Kairo AI" color={c.primary} icon="spark" /> : null}
        <AppText>{text}</AppText>
        {reply.status === 'answer' && reply.tips.length ? (
          <View style={{ gap: space.sm }}>
            {reply.tips.map((t) => (
              <View key={t} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
                <Icon name="check" size={18} color={c.primary} />
                <AppText variant="bodySmall" style={{ flex: 1 }}>
                  {t}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
        {reply.status === 'unavailable' && reply.reason === 'subscription' ? <Button label="See Kairo Pro" icon="spark" size="sm" onPress={() => router.push('/pro')} /> : null}
      </View>
    </Surface>
  );
}
