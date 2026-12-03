import { useMemo, useState } from 'react';
import { Modal, PanResponder, Pressable, TextInput, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { fonts, radius, space, useIsDark, useTheme } from '@/theme';

type Props = { open: boolean; minutes: number; onPick: (minutes: number) => void; onClose: () => void };

const DIAL = 256;
const MID = DIAL / 2;
/** Distance from the dial's centre to the middle of each number. */
const RING = MID - 28;
const KNOB = 48;
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const pad = (n: number) => String(n).padStart(2, '0');

/** Point on the ring for a clock position (0-59 sixtieths of a turn, 0 at the top). */
function spot(sixtieths: number) {
  const a = (sixtieths / 60) * 2 * Math.PI;
  return { x: MID + RING * Math.sin(a), y: MID - RING * Math.cos(a) };
}

/**
 * Material 3 time picker, drawn in JS so it follows Kairo's theme on every platform:
 * "Select time", big hour and minute boxes, a.m./p.m., a round dial you tap or drag
 * (hours first, then it moves to minutes), a keyboard switch for typing, Cancel and OK.
 */
export function ClockDialog(props: Props) {
  // A fresh dial each time it opens, starting from the quest's time.
  return props.open ? <Dial {...props} /> : null;
}

function Dial({ minutes, onPick, onClose }: Props) {
  const c = useTheme();
  const dark = useIsDark();
  const { width } = useWindowDimensions();
  const start = ((minutes % 1440) + 1440) % 1440;
  const [hour, setHour] = useState(Math.floor(start / 60) % 12 || 12);
  const [minute, setMinute] = useState(start % 60);
  const [pm, setPm] = useState(start >= 720);
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const [typing, setTyping] = useState(false);
  const [hourText, setHourText] = useState('');
  const [minuteText, setMinuteText] = useState('');
  const [bad, setBad] = useState(false);

  const pan = useMemo(() => {
    const pick = (e: GestureResponderEvent, done: boolean) => {
      const dx = e.nativeEvent.locationX - MID;
      const dy = e.nativeEvent.locationY - MID;
      if (Math.hypot(dx, dy) < 12) return;
      const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI)) * 60 + 60) % 60;
      if (mode === 'hour') {
        setHour(Math.round(turn / 5) % 12 || 12);
        // Like Android's clock: let go of the hour and it moves on to minutes.
        if (done) setMode('minute');
      } else {
        setMinute(Math.round(turn) % 60);
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => pick(e, false),
      onPanResponderMove: (e) => pick(e, false),
      onPanResponderRelease: (e) => pick(e, true),
    });
  }, [mode]);

  const toTyping = () => {
    setHourText(String(hour));
    setMinuteText(pad(minute));
    setBad(false);
    setTyping(true);
  };
  const toDial = () => {
    const h = Number(hourText);
    const m = Number(minuteText);
    if (h >= 1 && h <= 12) setHour(h);
    if (minuteText !== '' && m >= 0 && m <= 59) setMinute(m);
    setTyping(false);
    setBad(false);
  };

  const confirm = () => {
    let h = hour;
    let m = minute;
    if (typing) {
      h = Number(hourText);
      m = Number(minuteText || '0');
      if (!Number.isInteger(h) || !Number.isInteger(m) || h < 1 || h > 12 || m < 0 || m > 59) return setBad(true);
    }
    onPick(((h % 12) + (pm ? 12 : 0)) * 60 + m);
    onClose();
  };

  const sheet = dark ? c.surfaceContainerHigh : c.surfaceContainer;
  const well = dark ? c.surfaceContainerHighest : c.surfaceContainerHigh;
  const handAt = mode === 'hour' ? (hour % 12) * 5 : minute;
  const knob = spot(handAt);
  const labels = mode === 'hour' ? HOURS : MINUTES;
  const knobLabel = mode === 'hour' ? hour : minute % 5 === 0 ? minute : null;
  const box = (key: 'hour' | 'minute', label: string) => {
    const on = !typing && mode === key;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={key === 'hour' ? `Hour ${hour}` : `Minute ${minute}`}
        accessibilityState={{ selected: on }}
        onPress={() => setMode(key)}
        style={{ width: 96, height: 80, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accentSoft : well }}>
        <AppText style={{ fontFamily: fonts.display, fontSize: 48, lineHeight: 56, color: on ? c.accentText : c.onSurface }}>{label}</AppText>
      </Pressable>
    );
  };
  const field = (value: string, set: (v: string) => void, label: string, autoFocus?: boolean) => (
    <View style={{ gap: space.xs }}>
      <TextInput
        value={value}
        onChangeText={(v) => (set(v.replace(/\D/g, '').slice(0, 2)), setBad(false))}
        keyboardType="number-pad"
        maxLength={2}
        autoFocus={autoFocus}
        selectTextOnFocus
        accessibilityLabel={label}
        style={{
          width: 96,
          height: 72,
          borderRadius: radius.sm,
          backgroundColor: well,
          borderWidth: 2,
          borderColor: bad ? c.error : 'transparent',
          color: c.onSurface,
          textAlign: 'center',
          fontFamily: fonts.display,
          fontSize: 40,
          padding: 0,
        }}
      />
      <AppText variant="bodySmall" color="onSurfaceVariant">
        {label}
      </AppText>
    </View>
  );
  const period = (isPm: boolean) => {
    const on = pm === isPm;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPm ? 'PM' : 'AM'}
        accessibilityState={{ selected: on }}
        onPress={() => setPm(isPm)}
        style={{
          flex: 1,
          minHeight: 36,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: on ? c.accentSoft : c.outline,
          backgroundColor: on ? c.accentSoft : 'transparent',
        }}>
        <AppText variant="label" style={{ color: on ? c.accentText : c.onSurfaceVariant }}>
          {isPm ? 'p.m.' : 'a.m.'}
        </AppText>
      </Pressable>
    );
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <Pressable accessibilityLabel="Close time picker" onPress={onClose} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.scrim }} />
        <View style={{ width: Math.min(328, width - 2 * space.xl), backgroundColor: sheet, borderRadius: radius.hero, borderCurve: 'continuous', paddingTop: space.xl, paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.xl }}>
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ fontWeight: '500' }}>
            {typing ? 'Enter time' : 'Select time'}
          </AppText>

          <View style={{ flexDirection: 'row', alignItems: typing ? 'flex-start' : 'center', justifyContent: 'center', gap: space.sm }}>
            {typing ? field(hourText, setHourText, 'Hour', true) : box('hour', pad(hour))}
            <AppText style={{ fontFamily: fonts.display, fontSize: 48, lineHeight: typing ? 72 : 56, color: c.onSurface, width: 16, textAlign: 'center' }}>:</AppText>
            {typing ? field(minuteText, setMinuteText, 'Minute') : box('minute', pad(minute))}
            <View style={{ width: 52, height: typing ? 72 : 80, gap: space.xs, marginLeft: space.xs }}>
              {period(false)}
              {period(true)}
            </View>
          </View>

          {bad ? (
            <AppText variant="bodySmall" color="error" accessibilityLiveRegion="polite">
              Enter an hour from 1 to 12 and minutes from 00 to 59.
            </AppText>
          ) : null}

          {typing ? null : (
            <View
              {...pan.panHandlers}
              accessible
              accessibilityLabel={mode === 'hour' ? 'Clock dial, pick the hour' : 'Clock dial, pick the minutes'}
              style={{ width: DIAL, height: DIAL, borderRadius: MID, backgroundColor: well, alignSelf: 'center', ...({ userSelect: 'none' } as object) }}>
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: DIAL, height: DIAL }}>
                <View
                  style={{
                    position: 'absolute',
                    left: MID,
                    top: MID - 1,
                    width: RING,
                    height: 2,
                    backgroundColor: c.accent,
                    transformOrigin: 'left center',
                    transform: [{ rotate: `${handAt * 6 - 90}deg` }],
                  }}
                />
                <View style={{ position: 'absolute', left: MID - 4, top: MID - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} />
                <View style={{ position: 'absolute', left: knob.x - KNOB / 2, top: knob.y - KNOB / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: c.accent }} />
                {knobLabel === null ? <View style={{ position: 'absolute', left: knob.x - 3, top: knob.y - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: c.onAccent }} /> : null}
                {labels.map((n) => {
                  const p = spot(mode === 'hour' ? (n % 12) * 5 : n);
                  const onKnob = n === knobLabel;
                  return (
                    <View key={n} style={{ position: 'absolute', left: p.x - KNOB / 2, top: p.y - KNOB / 2, width: KNOB, height: KNOB, alignItems: 'center', justifyContent: 'center' }}>
                      <AppText variant="title" style={{ fontWeight: '500', color: onKnob ? c.onAccent : c.onSurface }}>
                        {mode === 'hour' ? n : pad(n)}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={typing ? 'Switch to clock' : 'Switch to typing'}
              onPress={typing ? toDial : toTyping}
              hitSlop={8}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -space.md }}>
              <Icon name={typing ? 'clock' : 'keyboard'} size={24} color={c.onSurfaceVariant} />
            </Pressable>
            <View style={{ flex: 1 }} />
            <TextButton label="Cancel" onPress={onClose} />
            <TextButton label="OK" onPress={confirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minWidth: 64, height: 48, paddingHorizontal: space.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.ripple : 'transparent' })}>
      <AppText variant="label" style={{ color: c.accentText }}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Every platform gets the dial now (it is drawn in JS), so the time row opens it instead of a stepper. */
export const HAS_CLOCK_DIAL = true;
