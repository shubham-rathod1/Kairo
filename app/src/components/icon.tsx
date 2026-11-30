import type { Icon as PhosphorIcon } from 'phosphor-react-native';
import { LightningIcon } from 'phosphor-react-native/src/icons/Lightning';
import { BarbellIcon } from 'phosphor-react-native/src/icons/Barbell';
import { ForkKnifeIcon } from 'phosphor-react-native/src/icons/ForkKnife';
import { TrendUpIcon } from 'phosphor-react-native/src/icons/TrendUp';
import { ShieldStarIcon } from 'phosphor-react-native/src/icons/ShieldStar';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { CircleIcon } from 'phosphor-react-native/src/icons/Circle';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight';
import { FireIcon } from 'phosphor-react-native/src/icons/Fire';
import { PiggyBankIcon } from 'phosphor-react-native/src/icons/PiggyBank';
import { BriefcaseIcon } from 'phosphor-react-native/src/icons/Briefcase';
import { HeartbeatIcon } from 'phosphor-react-native/src/icons/Heartbeat';
import { FlowerLotusIcon } from 'phosphor-react-native/src/icons/FlowerLotus';
import { SparkleIcon } from 'phosphor-react-native/src/icons/Sparkle';
import { FlagBannerIcon } from 'phosphor-react-native/src/icons/FlagBanner';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { PaperPlaneRightIcon } from 'phosphor-react-native/src/icons/PaperPlaneRight';
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise';
import { StarIcon } from 'phosphor-react-native/src/icons/Star';
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon';
import { BookOpenTextIcon } from 'phosphor-react-native/src/icons/BookOpenText';
import { UsersThreeIcon } from 'phosphor-react-native/src/icons/UsersThree';
import { DropIcon } from 'phosphor-react-native/src/icons/Drop';
import { PersonSimpleRunIcon } from 'phosphor-react-native/src/icons/PersonSimpleRun';
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy';
import { BrainIcon } from 'phosphor-react-native/src/icons/Brain';
import { CoinsIcon } from 'phosphor-react-native/src/icons/Coins';
import { ArrowClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowClockwise';
import { AlarmIcon } from 'phosphor-react-native/src/icons/Alarm';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { EnvelopeIcon } from 'phosphor-react-native/src/icons/Envelope';
import { LockSimpleIcon } from 'phosphor-react-native/src/icons/LockSimple';
import { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { CloudCheckIcon } from 'phosphor-react-native/src/icons/CloudCheck';
import { CloudSlashIcon } from 'phosphor-react-native/src/icons/CloudSlash';
import { MinusIcon } from 'phosphor-react-native/src/icons/Minus';
import { ArrowDownLeftIcon } from 'phosphor-react-native/src/icons/ArrowDownLeft';
import { ArrowUpRightIcon } from 'phosphor-react-native/src/icons/ArrowUpRight';
import { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone';
import { StopIcon } from 'phosphor-react-native/src/icons/Stop';
import { HandHeartIcon } from 'phosphor-react-native/src/icons/HandHeart';
import { PhoneIcon } from 'phosphor-react-native/src/icons/Phone';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { GraduationCapIcon } from 'phosphor-react-native/src/icons/GraduationCap';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { GearSixIcon } from 'phosphor-react-native/src/icons/GearSix';

/**
 * The app's one icon set: Phosphor, duotone weight, on every platform. Every icon in the app goes through
 * this map, so a new visual theme can swap the set (or the weight) here without touching screens.
 * Deep imports keep the bundle to the icons listed. Native tab bar icons stay SF Symbols / Material
 * (see app-tabs.tsx), picked to match.
 */
const ICONS = {
  bolt: LightningIcon, // Quests, XP
  train: BarbellIcon, // Strength stat, training
  fuel: ForkKnifeIcon, // Fuel, meals
  wealth: TrendUpIcon, // Wealth tab
  shield: ShieldStarIcon, // Discipline stat, tiers
  check: CheckIcon,
  checkCircle: CheckCircleIcon,
  circle: CircleIcon,
  add: PlusIcon,
  close: XIcon,
  forward: ArrowRightIcon,
  flame: FireIcon, // Streak
  savings: PiggyBankIcon,
  work: BriefcaseIcon,
  heart: HeartbeatIcon, // Vitality stat
  mind: FlowerLotusIcon,
  spark: SparkleIcon, // AI
  flag: FlagBannerIcon, // Dreams, focus
  person: UserIcon,
  star: StarIcon,
  sleep: MoonIcon,
  book: BookOpenTextIcon, // Journal
  people: UsersThreeIcon, // Charisma stat
  water: DropIcon,
  run: PersonSimpleRunIcon,
  trophy: TrophyIcon,
  brain: BrainIcon, // Intellect stat
  wallet: CoinsIcon, // Wealth stat, money
  refresh: ArrowClockwiseIcon,
  schedule: AlarmIcon, // Reminders, quest alarms
  eye: EyeIcon,
  eyeOff: EyeSlashIcon,
  mail: EnvelopeIcon,
  lock: LockSimpleIcon,
  logout: SignOutIcon,
  delete: TrashIcon,
  chevron: CaretRightIcon,
  cloud: CloudCheckIcon,
  cloudOff: CloudSlashIcon,
  minus: MinusIcon,
  income: ArrowDownLeftIcon,
  expense: ArrowUpRightIcon,
  mic: MicrophoneIcon,
  stop: StopIcon,
  support: HandHeartIcon,
  call: PhoneIcon,
  edit: PencilSimpleIcon,
  school: GraduationCapIcon,
  expand: CaretDownIcon,
  settings: GearSixIcon,
  send: PaperPlaneRightIcon, // Chat
  undo: ArrowCounterClockwiseIcon,
} as const satisfies Record<string, PhosphorIcon>;

export type IconName = keyof typeof ICONS;

/** The single weight used everywhere. */
export const ICON_WEIGHT = 'duotone' as const;

export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  const Glyph = ICONS[name];
  // A tick stays a clean stroke: duotone would draw a faint box behind it.
  return <Glyph size={size} color={color} weight={name === 'check' ? 'bold' : ICON_WEIGHT} />;
}
