// Run with `pnpm test` (node --test). Good morning / Good evening / Bedtime wording, tones, and saved settings.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NUDGE_LINES, nudgeText } from '../src/lib/daily-nudges.ts';
import { DEFAULT_REMINDERS, withDefaultItems } from '../src/lib/reminder-settings.ts';
import { alarmChannel, reminderChannel, toneOf, TONES } from '../src/lib/tones.ts';

const day = new Date(2026, 11, 10, 9, 0);
const next = new Date(2026, 11, 11, 9, 0);

describe('daily check-in wording', () => {
  it('greets by first name only, and without a name says just the greeting', () => {
    assert.equal(nudgeText('goodMorning', day, { name: '  Sam  Lee ' }).title, 'Good morning, Sam');
    assert.equal(nudgeText('goodMorning', day, {}).title, 'Good morning');
    assert.equal(nudgeText('goodEvening', day, { name: '' }).title, 'Good evening');
  });

  it('keeps a very long name short', () => {
    assert.ok(nudgeText('goodMorning', day, { name: 'A'.repeat(80) }).title.length <= 'Good morning, '.length + 24);
  });

  it('uses a different line on the next day, and the same line all day', () => {
    for (const id of ['goodMorning', 'goodEvening', 'bedtime'] as const) {
      assert.notEqual(nudgeText(id, day).body, nudgeText(id, next).body, id);
      assert.equal(nudgeText(id, new Date(2026, 11, 10, 0, 1)).body, nudgeText(id, new Date(2026, 11, 10, 23, 59)).body, id);
    }
  });

  it('works for dates before 2000 without breaking', () => {
    assert.ok(nudgeText('bedtime', new Date(1999, 0, 1)).body.length > 0);
  });

  it('cheers in the evening when every quest is done', () => {
    assert.match(nudgeText('goodEvening', day, { questsLeft: 0, questsTotal: 5 }).body, /Every quest cleared/);
    assert.doesNotMatch(nudgeText('goodEvening', day, { questsLeft: 2, questsTotal: 5 }).body, /Every quest cleared/);
    // No quests at all is not "all cleared".
    assert.doesNotMatch(nudgeText('goodEvening', day, { questsLeft: 0, questsTotal: 0 }).body, /Every quest cleared/);
  });

  it('mentions recovery at bedtime after a workout', () => {
    assert.match(nudgeText('bedtime', day, { trainedToday: true }).body, /trained today/);
  });

  it('keeps every line short enough for a notification and free of local references', () => {
    for (const lines of Object.values(NUDGE_LINES)) {
      assert.ok(lines.length >= 7);
      for (const l of lines) {
        assert.ok(l.length <= 100, l);
        assert.doesNotMatch(l, /india|rupee|₹|chai|diwali|namaste/i, l);
      }
    }
  });
});

describe('saved reminder settings', () => {
  it('adds the new check-ins to settings saved before they existed, keeping the old choices', () => {
    const old = { morning: { on: false, minutes: 480 }, workout: { on: true, minutes: 1080 }, meals: { on: true, minutes: 780 }, streak: { on: true, minutes: 1260 }, money: { on: true, minutes: 1140 } };
    const items = withDefaultItems(old);
    assert.deepEqual(items.morning, { on: false, minutes: 480 });
    assert.deepEqual(items.goodMorning, DEFAULT_REMINDERS.goodMorning);
    assert.deepEqual(items.bedtime, DEFAULT_REMINDERS.bedtime);
  });

  it('repairs broken saved values', () => {
    const items = withDefaultItems({ bedtime: { on: true, minutes: Number.NaN }, goodEvening: { on: true, minutes: 1440 + 30 } });
    assert.deepEqual(items.bedtime, DEFAULT_REMINDERS.bedtime);
    assert.equal(items.goodEvening.minutes, 30);
    assert.deepEqual(withDefaultItems(undefined), DEFAULT_REMINDERS);
  });

  it('puts Good morning before Daily quests and Bedtime last', () => {
    assert.ok(DEFAULT_REMINDERS.goodMorning.minutes < DEFAULT_REMINDERS.morning.minutes);
    assert.ok(DEFAULT_REMINDERS.bedtime.minutes > DEFAULT_REMINDERS.streak.minutes);
  });
});

describe('tones', () => {
  it('offers Moon Box with a file Android can use as a raw resource', () => {
    const moon = toneOf('moon', 'kairo');
    assert.equal(moon.file, 'moon_box.wav');
    for (const t of TONES) if (t.file) assert.match(t.file, /^[a-z0-9_]+\.wav$/);
  });

  it('falls back for an unknown saved tone', () => {
    assert.equal(toneOf('nope', 'kairo').id, 'kairo');
    assert.equal(toneOf(undefined, 'moon').id, 'moon');
  });

  it('keeps the channel ids earlier builds made, and gives every tone its own channel', () => {
    assert.equal(reminderChannel('system'), 'reminders');
    assert.equal(alarmChannel('kairo'), 'quest-alarms-v1');
    const ids = TONES.flatMap((t) => [reminderChannel(t.id), alarmChannel(t.id)]);
    assert.equal(new Set(ids).size, ids.length);
  });
});
