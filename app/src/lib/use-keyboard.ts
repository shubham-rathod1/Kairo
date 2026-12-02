import { useEffect, useState } from 'react';
import { Dimensions, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * How far the on-screen keyboard reaches up from the bottom of the screen, in dp (0 when closed).
 * Android only: the app draws edge to edge, so the window no longer shrinks for the keyboard and
 * KeyboardAvoidingView under a header misses by the header's height (the chat box hid behind it).
 * Screens that end at the bottom of the screen pad their bottom bar by this instead.
 */
export function useKeyboardInset(): number {
  const insets = useSafeAreaInsets();
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (process.env.EXPO_OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      const { height, screenY } = e.endCoordinates;
      // The top of the keyboard is the most direct answer; React Native's `height` leaves out the nav bar.
      const fromTop = Dimensions.get('screen').height - screenY;
      setInset(fromTop > height * 0.5 && fromTop < height + 200 ? fromTop : height + insets.bottom);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [insets.bottom]);
  return inset;
}

/** Bottom padding for a bar pinned to the bottom of a screen: above the keyboard when it is open, above the nav bar otherwise. */
export function useBottomBarPadding(closed: number, open = 8): number {
  const insets = useSafeAreaInsets();
  const kb = useKeyboardInset();
  return kb > 0 ? kb + open : Math.max(insets.bottom, closed);
}
