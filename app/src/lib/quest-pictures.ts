import type { ImageSource } from 'expo-image';

import type { IconName } from '@/components/icon';
import type { Stat } from '@/lib/plan/types';
import { STAT_PHOTO } from '@/lib/photos';

/**
 * The picture a quest can wear: a small bundled photo (192 px WebP, about 6 KB each, in
 * assets/images/quest) or one of the app's icons. A quest saves only the key ("books" or "icon:water"),
 * so it syncs as a few bytes and nothing is uploaded.
 */
export const QUEST_PHOTOS = {
  sunrise: require('../../assets/images/quest/sunrise.webp'),
  welcome: require('../../assets/images/quest/welcome.webp'),
  mountain: require('../../assets/images/quest/mountain.webp'),
  meditate: require('../../assets/images/quest/meditate.webp'),
  runners: require('../../assets/images/quest/runners.webp'),
  barbell: require('../../assets/images/quest/barbell.webp'),
  press: require('../../assets/images/quest/press.webp'),
  dumbbells: require('../../assets/images/quest/dumbbells.webp'),
  gymrack: require('../../assets/images/quest/gymrack.webp'),
  bowl: require('../../assets/images/quest/bowl.webp'),
  salad: require('../../assets/images/quest/salad.webp'),
  curry: require('../../assets/images/quest/curry.webp'),
  books: require('../../assets/images/quest/books.webp'),
  bills: require('../../assets/images/quest/bills.webp'),
  coins: require('../../assets/images/quest/coins.webp'),
  plant: require('../../assets/images/quest/plant.webp'),
} satisfies Record<string, ImageSource>;
export type QuestPhoto = keyof typeof QUEST_PHOTOS;

type Group<T> = { title: string; items: { key: T; label: string }[] };

export const PHOTO_GROUPS: Group<QuestPhoto>[] = [
  { title: 'Mind and mornings', items: [{ key: 'sunrise', label: 'Sunrise' }, { key: 'welcome', label: 'Walk' }, { key: 'mountain', label: 'Outdoors' }, { key: 'meditate', label: 'Meditate' }] },
  { title: 'Move', items: [{ key: 'runners', label: 'Run' }, { key: 'barbell', label: 'Lift' }, { key: 'press', label: 'Pull-ups' }, { key: 'dumbbells', label: 'Dumbbells' }, { key: 'gymrack', label: 'Gym' }] },
  { title: 'Food', items: [{ key: 'bowl', label: 'Plate' }, { key: 'salad', label: 'Salad' }, { key: 'curry', label: 'Cooking' }] },
  { title: 'Learn and money', items: [{ key: 'books', label: 'Read' }, { key: 'bills', label: 'Budget' }, { key: 'coins', label: 'Save' }, { key: 'plant', label: 'Grow money' }] },
];

export const ICON_GROUPS: Group<IconName>[] = [
  { title: 'Health', items: [{ key: 'water', label: 'Water' }, { key: 'sleep', label: 'Sleep' }, { key: 'pill', label: 'Vitamins' }, { key: 'tooth', label: 'Teeth' }, { key: 'bath', label: 'Bath' }, { key: 'heart', label: 'Heart' }, { key: 'mind', label: 'Meditate' }, { key: 'sun', label: 'Sunlight' }] },
  { title: 'Move', items: [{ key: 'run', label: 'Run' }, { key: 'walk', label: 'Walk' }, { key: 'bike', label: 'Cycle' }, { key: 'swim', label: 'Swim' }, { key: 'train', label: 'Lift' }] },
  { title: 'Food', items: [{ key: 'fuel', label: 'Meal' }, { key: 'carrot', label: 'Veg' }, { key: 'leaf', label: 'Greens' }, { key: 'coffee', label: 'Coffee' }, { key: 'cart', label: 'Groceries' }] },
  { title: 'Learn and work', items: [{ key: 'book', label: 'Read' }, { key: 'notebook', label: 'Notes' }, { key: 'pen', label: 'Write' }, { key: 'code', label: 'Code' }, { key: 'laptop', label: 'Work' }, { key: 'translate', label: 'Language' }, { key: 'brain', label: 'Study' }, { key: 'school', label: 'Course' }] },
  { title: 'Home and people', items: [{ key: 'broom', label: 'Clean' }, { key: 'plant', label: 'Plants' }, { key: 'dog', label: 'Pet' }, { key: 'call', label: 'Call' }, { key: 'people', label: 'Friends' }, { key: 'pray', label: 'Gratitude' }, { key: 'smiley', label: 'Mood' }] },
  { title: 'Money and hobbies', items: [{ key: 'wallet', label: 'Money' }, { key: 'savings', label: 'Save' }, { key: 'music', label: 'Music' }, { key: 'guitar', label: 'Guitar' }, { key: 'camera', label: 'Photos' }, { key: 'checklist', label: 'Plan' }, { key: 'calendar', label: 'Week' }, { key: 'flag', label: 'Goal' }] },
];

export type QuestPicture = { kind: 'photo'; source: ImageSource } | { kind: 'icon'; icon: IconName };

const ICON_KEYS = new Set<string>(ICON_GROUPS.flatMap((g) => g.items.map((i) => i.key)));

/** What a quest shows: its own picture when it has a known one, else the photo for its stat. */
export function questPicture(q: { image?: string; stat: Stat }): QuestPicture {
  const key = q.image;
  if (key?.startsWith('icon:') && ICON_KEYS.has(key.slice(5))) return { kind: 'icon', icon: key.slice(5) as IconName };
  if (key && key in QUEST_PHOTOS) return { kind: 'photo', source: QUEST_PHOTOS[key as QuestPhoto] };
  return { kind: 'photo', source: STAT_PHOTO[q.stat] };
}

/** The label of a picture key, for the form's "Picture" row. */
export function pictureLabel(key: string | undefined): string | undefined {
  if (!key) return undefined;
  const groups: Group<string>[] = key.startsWith('icon:') ? ICON_GROUPS : PHOTO_GROUPS;
  const k = key.startsWith('icon:') ? key.slice(5) : key;
  return groups.flatMap((g) => g.items).find((i) => i.key === k)?.label;
}
