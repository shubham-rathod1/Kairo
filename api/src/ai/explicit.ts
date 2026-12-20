/**
 * Explicit language wall for every AI feature (chat, journal read-back, money and daily reads, food
 * estimates, AI plans). Sexual content and profanity are refused politely when the user types them, and a
 * model reply that contains them is thrown away for a safe fallback. Pure and import-free.
 *
 * Kairo is a fitness and money app, so the lists stay clear of food and gym words that look alike:
 * chicken breast, clean and jerk, beef jerky, cocktail, butter, assess, glass, Scunthorpe, push it, cumin.
 */

export type ExplicitKind = 'sexual' | 'profanity';

/** Sexual content. Whole words (with their usual endings) only. */
const SEXUAL: RegExp[] = [
  /\b(porn\w*|pr0n|xxx|nsfw|hentai|onlyfans|milfs?|camgirls?|sexting|sexts?)\b/u,
  /\b(sex|sexy|sexual(ly)?|sexier|sexiest)\b/u,
  /\b(nudes|nudity|naked pics?)\b/u,
  /\b(blow ?jobs?|hand ?jobs?|rim ?jobs?|bj|deepthroat\w*|cum|cumming|cumshots?|jizz\w*|orgasm\w*|masturbat\w*|wank(ing|ed)?|jerk(ing|ed)? (it |my ?self )?off|jack(ing|ed)? off|fap(ping)?)\b/u,
  /\b(horny|boner|dildos?|erections?|fetish\w*|bdsm|threesomes?|orgy|orgies|hookers?|prostitut\w*|escort service|strip ?club|strippers?)\b/u,
  /\b(boobs?|boobies|tits|titties|pussy|pussies|dick|dicks|cocks?(?!-)|penis\w*|vaginas?|clit|clitoris|anal|butthole)\b/u,
  /\b(make love|have sex|had sex|having sex|get laid|got laid|one night stand)\b/u,
  // Hinglish, Spanish, French, German, Portuguese: the app is used worldwide. ("chodna" is left out: in
  // Hinglish it is also "quit", as in "sugar chodna hai".)
  /\b(chudai|sexo|follar|baiser|ficken|transar)\b/u,
];

/** Profanity and slurs. Masked spellings (f*ck, sh!t), spaced letters (f u c k) and stretched ones (fuuuck) are caught too. */
const PROFANITY: RegExp[] = [
  /\b(mother ?)?f+u+c+k+\w*|\bf+u+k+(ing|in|er|ers|ed|s)?\b|\bfck\w*|\bfcuk\w*|\bfuq\w*|\bphuck\w*/u,
  /\b(wtf|stfu|gtfo|mf|mfs)\b/u,
  /\b(bull|horse|dip|chicken)?shit+(s|ty|tier|tiest|head|hole|ting|ted|face|show)?\b/u,
  /\b(bitch\w*|bastards?|ass ?holes?|arse ?holes?|dumbass\w*|jackass\w*|smartass\w*|asswipe|dickheads?|douche\w*|cunts?|twats?|wankers?|sluts?|slutty|whores?|piss(ed)? off|pissing|bollocks|bugger off)\b/u,
  /\b(retard(ed|s)?|fag+(ot|ots|s)?|n[i1]gg(a|er|as|ers)|kike|tranny)\b/u,
  // Hinglish abuse. Mild or two-way words (saala, kutta "dog", bc "because") are left out.
  /\b(madarchod\w*|maderchod\w*|bh?e+n ?chod\w*|behen ?chod\w*|bsdk|bhosd\w*|chutiy\w*|chutia\w*|choot|gaand\w*|lund|lauda|lawda|lavda|lodu|randi\w*)\b/u,
  /(?<![\p{L}])(puta|puto|mierda|joder|pendejo|coño|merde|putain|connard|scheiße|scheisse|arschloch|caralho)(?![\p{L}])/u,
];

/** Leetspeak people use to dodge a filter: b1tch, p0rn, s3x, a$$. */
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i', '|': 'i' };
const VOWELS = ['u', 'i', 'a', 'o', 'e'];

function variants(text: string): string[] {
  const base = text.normalize('NFKC').toLowerCase().replace(/[\u200B-\u200D\u2060\uFEFF]/g, '');
  // Leetspeak only inside a word that has letters, so "500 kcal" or "$40" stay as they are.
  const leet = base
    .split(/(\s+)/)
    .map((w) => (/\p{L}/u.test(w) ? w.replace(/[013457@$!|]/g, (ch) => LEET[ch] ?? ch) : w))
    .join('');
  // "f*ck", "sh*t", "b#tch": a star or hash between letters hides a vowel; try each one.
  const masked = /\p{L}[*#]+\p{L}/u.test(leet) ? VOWELS.map((v) => leet.replace(/(\p{L})[*#]+(?=\p{L})/gu, `$1${v}`)) : [];
  const out = new Set([base, leet, ...masked]);
  for (const v of [...out]) {
    // "f u c k", "f.u.c.k", "s-h-i-t": single letters with separators become one word.
    out.add(v.replace(/(?<![\p{L}])(?:\p{L}[\s.\-_*]){2,}\p{L}(?![\p{L}])/gu, (m) => m.replace(/[\s.\-_*]/g, '')));
  }
  // "fuuuuck", "shiiit": a run of three or more of one letter counts once.
  for (const v of [...out]) out.add(v.replace(/(\p{L})\1{2,}/gu, '$1'));
  return [...out];
}

/** What kind of explicit language the text holds, or null when it is clean. */
export function explicitKind(text: string): ExplicitKind | null {
  if (!text) return null;
  const vs = variants(text);
  if (vs.some((v) => SEXUAL.some((r) => r.test(v)))) return 'sexual';
  if (vs.some((v) => PROFANITY.some((r) => r.test(v)))) return 'profanity';
  return null;
}

export const isExplicit = (text: string) => explicitKind(text) !== null;

/** True when any of the texts holds explicit language. */
export const anyExplicit = (texts: readonly (string | null | undefined)[]) => texts.some((t) => !!t && isExplicit(t));

/** The polite answer when the user's own message was explicit. */
export const EXPLICIT_REFUSAL = "Let's keep it clean. I can't help with explicit or abusive language, but I'm here for your training, food, money and habits. Ask me about those any time.";

/** The safe reply when a model answer came back with explicit language and was thrown away. */
export const EXPLICIT_FALLBACK = "Sorry, I can't answer that one. Ask me about your training, food, money or habits.";
