import type { ImageSource } from 'expo-image';

import type { Stat } from '@/lib/plan/types';

/**
 * Bundled stock photos (Unsplash licence, see assets/images/photos/CREDITS.md). Photos carry each
 * screen's mood so the UI colours can stay quiet.
 */
export const PHOTOS = {
  welcome: require('../../assets/images/photos/welcome.jpg'),
  sunrise: require('../../assets/images/photos/sunrise.jpg'),
  night: require('../../assets/images/photos/night.jpg'),
  barbell: require('../../assets/images/photos/barbell.jpg'),
  press: require('../../assets/images/photos/press.jpg'),
  bowl: require('../../assets/images/photos/bowl.jpg'),
  plant: require('../../assets/images/photos/plant.jpg'),
  mountain: require('../../assets/images/photos/mountain.jpg'),
  runners: require('../../assets/images/photos/runners.jpg'),
  dumbbells: require('../../assets/images/photos/dumbbells.jpg'),
  gymrack: require('../../assets/images/photos/gymrack.jpg'),
  barbellSq: require('../../assets/images/photos/barbell-sq.jpg'),
  pressSq: require('../../assets/images/photos/press-sq.jpg'),
  curry: require('../../assets/images/photos/curry.jpg'),
  salad: require('../../assets/images/photos/salad.jpg'),
  bills: require('../../assets/images/photos/bills.jpg'),
  books: require('../../assets/images/photos/books.jpg'),
  meditate: require('../../assets/images/photos/meditate.jpg'),
  coins: require('../../assets/images/photos/coins.jpg'),
  tileBody: require('../../assets/images/photos/tile-body.jpg'),
  tileHabits: require('../../assets/images/photos/tile-habits.jpg'),
  tileMoney: require('../../assets/images/photos/tile-money.jpg'),
  tileFood: require('../../assets/images/photos/tile-food.jpg'),
} satisfies Record<string, ImageSource>;

/** Small square thumbnail for a quest, by its stat. */
export const STAT_PHOTO: Record<Stat, ImageSource> = {
  strength: PHOTOS.barbellSq,
  discipline: PHOTOS.meditate,
  vitality: PHOTOS.salad,
  wealth: PHOTOS.coins,
  intellect: PHOTOS.books,
  charisma: PHOTOS.runners,
};

/** A banner for a dream, picked from words in its title. */
export function dreamPhoto(title: string): ImageSource {
  const t = title.toLowerCase();
  if (/(trip|travel|trek|mountain|hike|visit|tour|holiday|vacation)/.test(t)) return PHOTOS.mountain;
  if (/(run|marathon|race|fit|body|weight|muscle|gym)/.test(t)) return PHOTOS.runners;
  return PHOTOS.plant;
}

/** The Quests hero: the sunrise field by day, the same field by moonlight from 6 PM to 5 AM (phone time). */
export const heroPhoto = (hour = new Date().getHours()): ImageSource => (hour >= 18 || hour < 5 ? PHOTOS.night : PHOTOS.sunrise);
