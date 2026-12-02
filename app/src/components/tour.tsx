import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TAB_BAR_GAP, TAB_BAR_HEIGHT } from '@/components/app-tabs';
import { TOUR_STEPS, shownSteps, stepAfter, tooltipPlacement, type TourTarget } from '@/lib/tour';
import { radius, space, useTheme } from '@/theme';

type Box = { x: number; y: number; width: number; height: number };

const PAD = 6;
/** Corner radius of the floating tab bar (app-tabs). */
const TAB_BAR_RADIUS = 26;

/** Elements the tour can spotlight register here while mounted. */
const spots = new Map<TourTarget, View>();

/** Wrap anything the guided tour should be able to point at. */
export function TourSpot({ id, children }: { id: TourTarget; children: ReactNode }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    const node = ref.current;
    if (node) spots.set(id, node);
    return () => {
      if (node && spots.get(id) === node) spots.delete(id);
    };
  }, [id]);
  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}

const measure = (node: View) =>
  new Promise<Box>((resolve) => {
    // react-native-web's measureInWindow ignores the ScrollView's own scroll; the DOM rect doesn't.
    if (process.env.EXPO_OS === 'web') {
      const r = (node as unknown as { getBoundingClientRect: () => DOMRect }).getBoundingClientRect();
      resolve({ x: r.left, y: r.top, width: r.width, height: r.height });
      return;
    }
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Measure until the element stops moving (scrolling and layout can lag a frame or two). */
async function settled(node: View): Promise<Box> {
  let prev = await measure(node);
  for (let i = 0; i < 12; i++) {
    await wait(60);
    const next = await measure(node);
    if (Math.abs(next.x - prev.x) < 1 && Math.abs(next.y - prev.y) < 1 && Math.abs(next.height - prev.height) < 1) return next;
    prev = next;
  }
  return prev;
}

/** Rounded-rectangle hole in a full-screen rectangle, drawn with the even-odd rule. */
function cutout(w: number, h: number, b: Box, r: number) {
  const x = b.x;
  const y = b.y;
  const x2 = b.x + b.width;
  const y2 = b.y + b.height;
  const rr = Math.min(r, b.width / 2, b.height / 2);
  return (
    `M0 0H${w}V${h}H0Z ` +
    `M${x + rr} ${y}H${x2 - rr}Q${x2} ${y} ${x2} ${y + rr}V${y2 - rr}Q${x2} ${y2} ${x2 - rr} ${y2}H${x + rr}Q${x} ${y2} ${x} ${y2 - rr}V${y + rr}Q${x} ${y} ${x + rr} ${y}Z`
  );
}

/**
 * First-run coach marks: dims the screen, cuts a hole around one element at a time and explains it,
 * with Next / Skip and step dots. `scroll` lets the tour bring an element into view first.
 */
export function GuidedTour({ visible, onDone, scroll }: { visible: boolean; onDone: () => void; scroll?: { offset: () => number; to: (y: number) => void } }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);

  // Once finished, don't restart while the parent is still hiding the tour.
  const ended = useRef(false);
  useEffect(() => {
    if (visible) ended.current = false;
  }, [visible]);

  const finish = useCallback(() => {
    ended.current = true;
    setStep(null);
    setBox(null);
    onDone();
  }, [onDone]);

  useEffect(() => {
    if (visible && size && step === null && !ended.current) setStep(stepAfter(-1, (t) => spots.has(t)));
  }, [visible, size, step]);

  // Measure the current step's element, scrolling it into view when it is off screen or under the tooltip.
  useEffect(() => {
    if (step === null || !size) return;
    let live = true;
    let poll: ReturnType<typeof setInterval> | undefined;
    const target = TOUR_STEPS[step]!.target;
    (async () => {
      setBox(null);
      if (target === 'tabs') {
        // Same box as the floating bar in app-tabs: inset by the gutter, lifted off the bottom edge.
        const bottom = Math.max(insets.bottom, space.xs) + TAB_BAR_GAP;
        if (live) setBox({ x: space.lg, y: size.h - bottom - TAB_BAR_HEIGHT, width: size.w - space.lg * 2, height: TAB_BAR_HEIGHT });
        return;
      }
      const node = spots.get(target);
      if (!node) {
        const next = stepAfter(step, (t) => spots.has(t));
        if (next === null) finish();
        else setStep(next);
        return;
      }
      let b = await measure(node);
      const roomTop = insets.top + space.lg;
      const roomBottom = size.h - TAB_BAR_HEIGHT - TAB_BAR_GAP - insets.bottom - 200;
      if (scroll && (b.y < roomTop || b.y + Math.min(b.height, 240) > roomBottom)) {
        scroll.to(Math.max(0, scroll.offset() + b.y - size.h * 0.22));
      }
      b = await settled(node);
      if (!live) return;
      setBox(b);
      // Keep following the element: late layout or scroll would otherwise leave the spotlight behind.
      poll = setInterval(async () => {
        const m = await measure(node);
        if (live) setBox((cur) => (cur && Math.abs(cur.y - m.y) < 1 && Math.abs(cur.x - m.x) < 1 && Math.abs(cur.height - m.height) < 1 ? cur : m));
      }, 250);
    })();
    return () => {
      live = false;
      if (poll) clearInterval(poll);
    };
  }, [step, size, insets.top, insets.bottom, scroll, finish]);

  const next = () => {
    Haptics.selectionAsync().catch(() => {});
    const n = step === null ? null : stepAfter(step, (t) => spots.has(t));
    if (n === null) finish();
    else setStep(n);
  };

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const s = step === null ? null : TOUR_STEPS[step]!;
  const hole = box ? { x: box.x - PAD, y: box.y - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 } : null;
  const last = step !== null && stepAfter(step, (t) => spots.has(t)) === null;
  // Dots count only the steps that will show, so the last one is never "4 of 6".
  const shown = shownSteps((t) => spots.has(t));
  const at = step === null ? -1 : shown.indexOf(step);
  const place = hole && size ? tooltipPlacement(hole, size.h) : 'below';

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={finish}>
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {size ? (
          <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
            <Svg width={size.w} height={size.h}>
              {hole ? (
                <>
                  <Path d={cutout(size.w, size.h, hole, s?.target === 'tabs' ? TAB_BAR_RADIUS + PAD : radius.lg + PAD)} fill={c.scrim} fillRule="evenodd" />
                  <Rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx={s?.target === 'tabs' ? TAB_BAR_RADIUS + PAD : radius.lg + PAD} fill="none" stroke={c.primary} strokeWidth={2} />
                </>
              ) : (
                <Rect x={0} y={0} width={size.w} height={size.h} fill={c.scrim} />
              )}
            </Svg>
          </Animated.View>
        ) : null}

        {/* Taps on the dimmed area do nothing; only the buttons move the tour on. */}
        <Pressable style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} onPress={() => {}} accessible={false} />

        {s && hole && size ? (
          <Animated.View
            key={step}
            entering={FadeInDown.duration(260)}
            style={{
              position: 'absolute',
              left: space.lg,
              right: space.lg,
              ...(place === 'below' ? { top: Math.min(hole.y + hole.height + space.md, size.h - 220) } : { bottom: Math.max(size.h - hole.y + space.md, insets.bottom + space.lg) }),
              padding: space.lg,
              gap: space.md,
              borderRadius: radius.lg,
              borderCurve: 'continuous',
              backgroundColor: c.surfaceContainerHigh,
              borderWidth: 1,
              borderColor: c.hairline,
            }}
            accessibilityViewIsModal
            accessibilityLiveRegion="polite">
            <View style={{ gap: space.xs }}>
              <AppText variant="title">{s.title}</AppText>
              <AppText variant="body" color="onSurfaceVariant">
                {s.body}
              </AppText>
            </View>
            {s.target === 'tabs' ? <TabPointers count={5} width={size.w} /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${at + 1} of ${shown.length}`}>
                {shown.map((i) => (
                  <View key={i} style={{ width: i === step ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === step ? c.primary : c.outline }} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                {!last ? <Button label="Skip" variant="text" size="sm" onPress={finish} /> : null}
                <Button label={last ? "Let's go" : 'Next'} size="sm" icon={last ? 'forward' : undefined} onPress={next} />
              </View>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

/** Small labels pointing at the bottom tabs, left to right. */
function TabPointers({ count, width }: { count: number; width: number }) {
  const c = useTheme();
  const labels = ['Quests', 'Train', 'Fuel', 'Wealth', 'Status'].slice(0, count);
  const inner = width - space.lg * 2 - space.lg * 2;
  return (
    <View style={{ flexDirection: 'row', width: inner }}>
      {labels.map((l) => (
        <View key={l} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
          <AppText variant="labelSmall" style={{ fontSize: 9.5, letterSpacing: 0.4, color: l === 'Quests' || l === 'Status' ? c.onSurfaceVariant : c.primary }}>
            {l}
          </AppText>
          <AppText variant="labelSmall" color="onSurfaceVariant" style={{ fontSize: 11, letterSpacing: 0 }}>
            ↓
          </AppText>
        </View>
      ))}
    </View>
  );
}
