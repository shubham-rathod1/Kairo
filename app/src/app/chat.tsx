import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { ApiError } from '@/lib/api';
import { useBilling } from '@/lib/billing';
import { useDictation } from '@/lib/use-dictation';
import { useBottomBarPadding, useKeyboardInset } from '@/lib/use-keyboard';
import { applyActions, MSG_MAX_CHARS, sendChat, type ChatQuota, type ChatReply } from '@/lib/chat';
import { historyOf, useChat, type ChatMessage } from '@/store/chat';
import { useGame } from '@/store/game';
import { useMonthMoney } from '@/store/month-money';
import { alpha, layout, space, useTheme } from '@/theme';

const STARTERS = ['What should I eat today for more protein?', 'Add a quest to stretch for 10 minutes', 'I drank 2 glasses of water', 'I spent 250 on lunch'];

/** "today", "this week" or "this month", for the message allowance. */
const windowWords = (q: ChatQuota | null) => (q?.window === 'week' ? 'this week' : q?.window === 'month' ? 'this month' : 'today');

/** Plain words for why Kairo could not answer. Never model text. */
function unavailableText(reason: string, q: ChatQuota | null, free: boolean): string {
  if (reason === 'subscription') return 'Chat with Kairo is part of Kairo Pro.';
  if (reason === 'quota') {
    if (free) return "That's this week's free messages. Kairo Pro gives you 20 a day.";
    if (q?.window === 'month') return "That's this month's fair-use messages. You get more as the month rolls on.";
    return "That's today's messages. You get more tomorrow.";
  }
  if (reason === 'budget' || reason === 'no-key' || reason === 'off') return 'Kairo is resting right now. Try again later.';
  return "I couldn't answer that one. Try asking it a different way.";
}

/** Undo for the latest reply's changes, while this screen is open. */
const undos = new Map<string, () => void>();

/**
 * Chat with Kairo about your own training, food, money and habits. Kairo knows your onboarding answers
 * and plan (the server adds them every turn), can make the changes you ask for, and shows each one with Undo.
 */
export default function ChatScreen() {
  const c = useTheme();
  const messages = useChat((s) => s.messages);
  const add = useChat((s) => s.add);
  const patch = useChat((s) => s.patch);
  const clear = useChat((s) => s.clear);
  const profile = useGame((s) => s.profile);
  const m = useMonthMoney();
  const tier = useBilling((s) => s.access?.tier);
  // The box's words: typed, or said through the mic (on-device speech to text, like the journal).
  const d = useDictation('');
  const text = d.text;
  const setText = d.setText;
  const kb = useKeyboardInset();
  const bottom = useBottomBarPadding(space.md, space.sm);
  const [busy, setBusy] = useState(false);
  const [quota, setQuota] = useState<ChatQuota | null>(null);
  const scroll = useRef<ScrollView>(null);
  const firstName = profile?.name?.trim().split(/\s+/)[0];

  const shown = d.interim ? `${text}${text ? ' ' : ''}${d.interim}` : text;
  const t = shown.trim();
  // Free accounts get a few messages a week; the server's quota decides, the screen only mirrors it.
  const locked = quota?.remaining === 0;
  const canSend = t.length >= 1 && t.length <= MSG_MAX_CHARS && !busy && !locked;

  const send = async (raw = t) => {
    const msg = raw.trim();
    if (!msg || busy) return;
    d.cancel();
    setBusy(true);
    setText('');
    add({ role: 'user', text: msg });
    try {
      const spending = m && profile ? { month: m.month, currency: profile.currency, income: m.incomeThisMonth, saveTarget: m.saveThisMonth, txns: m.inMonth } : undefined;
      const r = await sendChat(historyOf(useChat.getState().messages), spending);
      setQuota(r.quota);
      const reply: ChatReply = r.reply;
      if (reply.status === 'answer') {
        const applied = applyActions(reply.actions);
        const id = add({ role: 'assistant', text: reply.text, status: 'answer', done: applied.labels });
        if (applied.undo) undos.set(id, applied.undo);
      } else {
        add({ role: 'assistant', text: reply.status === 'refused' ? reply.text : reply.status === 'support' ? '' : unavailableText(reply.reason, r.quota, r.tier === 'free'), status: reply.status });
      }
    } catch (e) {
      add({
        role: 'assistant',
        status: 'unavailable',
        text: e instanceof ApiError && e.status === 429 ? 'Slow down a little. Try again in a minute.' : e instanceof ApiError && e.status !== 0 ? e.message : "Couldn't reach Kairo. Check your connection and try again.",
      });
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
    }
  };

  // Keep the latest message in view when the keyboard opens or closes.
  useEffect(() => {
    requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
  }, [kb]);

  const lastAssistant = [...messages].reverse().find((x) => x.role === 'assistant')?.id;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} enabled={process.env.EXPO_OS === 'ios'} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          headerRight: () =>
            messages.length ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Start a new chat" onPress={() => (undos.clear(), clear())} hitSlop={8}>
                <AppText variant="label" color="primary">
                  New chat
                </AppText>
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        contentContainerStyle={{ padding: layout.gutter, gap: space.lg, paddingBottom: space.xl }}>
        {messages.length === 0 ? (
          <View style={{ gap: space.lg, paddingTop: space.md }}>
            <AppText variant="headline">{firstName ? `Hi ${firstName}` : 'Hi'}</AppText>
            <AppText color="onSurfaceVariant">
              Ask me about your training, food, money or habits. I know your plan and goals, what you logged today and your Wealth numbers, and I can add or tick quests, log meals, water and expenses, and save foods or exercises for you. Every change shows up here with Undo. I don’t chat about anything else.
            </AppText>
            <ChipGroup>
              {STARTERS.map((s) => (
                <Chip key={s} label={s} selected={false} onPress={() => (locked ? undefined : void send(s))} />
              ))}
            </ChipGroup>
          </View>
        ) : null}
        {messages.map((msg) => (
          <Bubble key={msg.id} msg={msg} canUndo={msg.id === lastAssistant && undos.has(msg.id) && !msg.undone} onUndo={() => (undos.get(msg.id)?.(), undos.delete(msg.id), patch(msg.id, { undone: true }))} />
        ))}
        {busy ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Kairo is thinking…
          </AppText>
        ) : null}
        {tier === 'free' && quota?.remaining === 0 ? (
          <Surface tint={c.primaryContainer}>
            <View style={{ gap: space.md }}>
              <AppText>You’ve used this week’s free messages. Kairo Pro gives you 20 a day, plus journal reflections and spending checks.</AppText>
              <Button label="See Kairo Pro" icon="spark" size="sm" onPress={() => router.push('/pro')} />
            </View>
          </Surface>
        ) : null}
      </ScrollView>

      <View style={{ paddingHorizontal: layout.gutter, paddingTop: space.sm, paddingBottom: bottom, gap: space.sm, backgroundColor: c.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
          <View style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: c.surfaceContainer, borderRadius: 28, paddingLeft: space.xl, paddingRight: d.available ? space.xs : space.xl, borderWidth: d.listening ? 2 : 0, borderColor: c.error }}>
            <TextInput
              value={shown}
              onChangeText={setText}
              editable={!locked && !d.listening}
              multiline
              maxLength={MSG_MAX_CHARS}
              placeholder={locked ? `No more messages ${windowWords(quota)}` : d.listening ? 'Listening…' : 'Message Kairo'}
              placeholderTextColor={d.listening ? c.error : c.onSurfaceVariant}
              accessibilityLabel="Message Kairo"
              style={{ flex: 1, color: c.onSurface, fontSize: 16, lineHeight: 22, maxHeight: 110, paddingTop: 17, paddingBottom: 17 }}
            />
            {d.available && !locked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={d.listening ? 'Stop listening' : 'Talk instead of typing'}
                onPress={() => (d.listening ? d.stop() : void d.start('en-IN'))}
                hitSlop={4}
                style={({ pressed }) => ({ width: 48, height: 48, marginBottom: 4, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: d.listening ? c.error : pressed ? c.ripple : 'transparent' })}>
                <Icon name={d.listening ? 'stop' : 'mic'} size={22} color={d.listening ? c.onPrimary : c.onSurfaceVariant} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !canSend }}
            disabled={!canSend}
            onPress={() => void send()}
            style={{ width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary, opacity: canSend ? 1 : 0.4 }}>
            <Icon name="send" size={24} color={c.onPrimary} />
          </Pressable>
        </View>
        {d.error ? (
          <AppText variant="bodySmall" color="error" accessibilityLiveRegion="polite">
            {d.error}
          </AppText>
        ) : null}
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {quota ? `${quota.remaining} of ${quota.limit} messages left ${windowWords(quota)} · ` : ''}General guidance, not medical or financial advice.
        </AppText>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ msg, canUndo, onUndo }: { msg: ChatMessage; canUndo: boolean; onUndo: () => void }) {
  const c = useTheme();
  if (msg.role === 'user') {
    return (
      <View style={{ alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: c.primaryContainer, borderRadius: 22, borderBottomRightRadius: 6, paddingVertical: space.md, paddingHorizontal: space.lg }}>
        <AppText style={{ color: c.onPrimaryContainer }}>{msg.text}</AppText>
      </View>
    );
  }
  if (msg.status === 'support') {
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
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '88%', gap: space.sm }}>
      <View style={{ backgroundColor: c.surfaceContainer, borderRadius: 22, borderBottomLeftRadius: 6, paddingVertical: space.md, paddingHorizontal: space.lg, gap: space.sm }}>
        <AppText color={msg.status === 'answer' ? undefined : 'onSurfaceVariant'}>{msg.text}</AppText>
        {msg.done?.map((d) => (
          <View key={d} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', opacity: msg.undone ? 0.5 : 1 }}>
            <Icon name={msg.undone ? 'undo' : 'check'} size={18} color={msg.undone ? c.onSurfaceVariant : c.success} />
            <AppText variant="bodySmall" style={{ flex: 1, textDecorationLine: msg.undone ? 'line-through' : 'none' }}>
              {d}
            </AppText>
          </View>
        ))}
        {msg.undone ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Undone.
          </AppText>
        ) : null}
      </View>
      {canUndo ? <Button label="Undo" icon="undo" size="sm" variant="text" onPress={onUndo} /> : null}
    </View>
  );
}
