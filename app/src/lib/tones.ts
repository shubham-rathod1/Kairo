/**
 * Notification tones. Android fixes a channel's sound when the channel is first made, so every tone
 * gets its own channel id; picking a tone just sends alerts to that tone's channel. Files live in
 * assets/sounds and are listed in app.json (expo-notifications "sounds"), so a new tone needs a new build.
 */
export type ToneId = 'moon' | 'kairo' | 'system';

export type Tone = { id: ToneId; title: string; body: string; file?: string };

export const TONES: Tone[] = [
  { id: 'moon', title: 'Moon Box', body: 'Soft and warm, made for everyday nudges', file: 'moon_box.wav' },
  { id: 'kairo', title: 'Kairo chime', body: 'Bright and clear, hard to miss', file: 'kairo_alarm.wav' },
  { id: 'system', title: 'Phone default', body: 'Whatever your phone uses for notifications' },
];

export const DEFAULT_REMINDER_TONE: ToneId = 'moon';
export const DEFAULT_ALARM_TONE: ToneId = 'kairo';

export function toneOf(id: string | undefined, fallback: ToneId): Tone {
  return TONES.find((t) => t.id === id) ?? TONES.find((t) => t.id === fallback)!;
}

/**
 * Channel for general reminders and for quest alarms with a given tone. The phone-default reminder
 * channel keeps its old id ('reminders') and the Kairo-chime alarm channel keeps 'quest-alarms-v1',
 * so channels made by earlier builds (and any sound the user set on them in system settings) carry over.
 */
export function reminderChannel(id: ToneId): string {
  return id === 'system' ? 'reminders' : `reminders-${id}-v1`;
}

export function alarmChannel(id: ToneId): string {
  return id === 'kairo' ? 'quest-alarms-v1' : `quest-alarms-${id}-v1`;
}
