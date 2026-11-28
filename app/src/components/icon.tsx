import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolView, type SFSymbol } from 'expo-symbols';

/** One icon vocabulary: Material on Android/web, SF Symbols on iOS. */
const ICONS = {
  bolt: { md: 'bolt', sf: 'bolt.fill' },
  train: { md: 'fitness-center', sf: 'dumbbell.fill' },
  fuel: { md: 'restaurant', sf: 'fork.knife' },
  wealth: { md: 'trending-up', sf: 'chart.line.uptrend.xyaxis' },
  shield: { md: 'shield', sf: 'shield.fill' },
  check: { md: 'check', sf: 'checkmark' },
  checkCircle: { md: 'check-circle', sf: 'checkmark.circle.fill' },
  circle: { md: 'radio-button-unchecked', sf: 'circle' },
  add: { md: 'add', sf: 'plus' },
  close: { md: 'close', sf: 'xmark' },
  forward: { md: 'arrow-forward', sf: 'arrow.right' },
  flame: { md: 'local-fire-department', sf: 'flame.fill' },
  savings: { md: 'savings', sf: 'banknote.fill' },
  work: { md: 'work', sf: 'briefcase.fill' },
  heart: { md: 'favorite', sf: 'heart.fill' },
  mind: { md: 'self-improvement', sf: 'figure.mind.and.body' },
  spark: { md: 'auto-awesome', sf: 'sparkles' },
  flag: { md: 'flag', sf: 'flag.fill' },
  person: { md: 'person', sf: 'person.fill' },
  star: { md: 'star', sf: 'star.fill' },
  sleep: { md: 'bedtime', sf: 'moon.fill' },
  book: { md: 'menu-book', sf: 'book.fill' },
  people: { md: 'groups', sf: 'person.3.fill' },
  water: { md: 'water-drop', sf: 'drop.fill' },
  run: { md: 'directions-run', sf: 'figure.run' },
  trophy: { md: 'emoji-events', sf: 'trophy.fill' },
  brain: { md: 'psychology', sf: 'brain.head.profile' },
  wallet: { md: 'account-balance-wallet', sf: 'wallet.pass.fill' },
  refresh: { md: 'refresh', sf: 'arrow.clockwise' },
  schedule: { md: 'schedule', sf: 'clock.fill' },
  eye: { md: 'visibility', sf: 'eye' },
  eyeOff: { md: 'visibility-off', sf: 'eye.slash' },
  mail: { md: 'mail', sf: 'envelope.fill' },
  lock: { md: 'lock', sf: 'lock.fill' },
  logout: { md: 'logout', sf: 'rectangle.portrait.and.arrow.right' },
  delete: { md: 'delete', sf: 'trash' },
  chevron: { md: 'chevron-right', sf: 'chevron.right' },
  cloud: { md: 'cloud-done', sf: 'checkmark.icloud.fill' },
  cloudOff: { md: 'cloud-off', sf: 'icloud.slash' },
  minus: { md: 'remove', sf: 'minus' },
  income: { md: 'south-west', sf: 'arrow.down.left' },
  expense: { md: 'north-east', sf: 'arrow.up.right' },
  mic: { md: 'mic', sf: 'mic.fill' },
  stop: { md: 'stop', sf: 'stop.fill' },
  support: { md: 'volunteer-activism', sf: 'hand.raised.fill' },
  call: { md: 'call', sf: 'phone.fill' },
  edit: { md: 'edit', sf: 'pencil' },
  school: { md: 'school', sf: 'graduationcap.fill' },
  expand: { md: 'expand-more', sf: 'chevron.down' },
  settings: { md: 'settings', sf: 'gearshape.fill' },
} as const satisfies Record<string, { md: keyof typeof MaterialIcons.glyphMap; sf: string }>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  const icon = ICONS[name];
  if (process.env.EXPO_OS === 'ios') {
    return <SymbolView name={icon.sf as SFSymbol} tintColor={color} size={size} resizeMode="scaleAspectFit" />;
  }
  return <MaterialIcons name={icon.md} size={size} color={color} />;
}
