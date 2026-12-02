import Constants from 'expo-constants';

import { playSubscriptionsUrl } from '@/lib/legal';

/** This build's Google Play subscriptions page (the package comes from app.json, so a rename follows). */
export const PLAY_SUBSCRIPTIONS_URL = playSubscriptionsUrl(Constants.expoConfig?.android?.package);
