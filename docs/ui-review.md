# Kairo UI review: polish pass (28 Nov 2026)

These screenshots are from the local web build at phone size (390×844), signed in with the local test
account (Level 1, no logs yet). Before shots are in `docs/ui-review/before/`, after shots in
`docs/ui-review/after/`.

Scope: polish only. The pre-Phase-1 layout stays, including the dark theme and the tier colours.

Method:
- A design critique of each screen. I used the design-critique plugin: first impression, usability,
  hierarchy, consistency, accessibility.
- A design-system consistency audit. I used the expo-design-system plugin's native-slop and drift
  checks against the app's own system (`src/theme`).
- The ui-consistency plugin isn't installed in this session, so I did its checklist by hand
  (below).

## Consistency checklist (the project's own system)

| Rule | Where it lives | Status before |
|---|---|---|
| Colours only in `src/theme` (colors.ts and accents.ts) | `CLAUDE.md`, header of `colors.ts` | 19 hex literals in `.tsx` files: `#0A0A12` ink on accent fills (×9), hero gradient second stops `#FFB347`, `#FF8A3D`, `#FF7A3D` (×6), `#FFFFFF` in Button |
| Spacing from `space` (4-pt grid) | `src/theme/index.ts` | Mostly fine. A few local nudges (`gap: 3`, `paddingLeft: 4`) are acceptable |
| Type from `AppText` variants | `src/theme/index.ts` `type` | Fine. Some `fontSize` overrides on labelSmall/number for compact chips |
| One card surface (`Surface`) and one list row (`ActionRow`, `LogRow`, `InfoRow`) | `components/` | Fine |
| Pressed feedback on every tappable | `Pressable` everywhere, no Touchable* | Fine |
| Entrance animations only for one-time moments | Welcome, Reveal, tour | The tab hints faded in on every first render. On web they mounted while the tab was hidden and stayed half-faded |

## Findings

| # | Screen | Issue | Fix | Effort | Done |
|---|---|---|---|---|---|
| 1 | Quests | Next move repeats the first quest row ("Wake up at the same time" twice, one above the other) when the move is just "Mark done" | Show Next move only when it adds something: a logger, the evening journal, or "Day cleared". The plain tick-off is already the first row | S | ✓ |
| 2 | Quests / level card | "0 day streak" on day one reads like a failure | "Start a streak" at 0; "1 day streak" from day one | S | ✓ |
| 3 | Quests / Today | Clearing the day looks the same as an open day | Tint the Today card success-green and swap the ring to a check when every daily quest is done | S | ✓ |
| 4 | Wealth | The Saving tile says ₹36,000 in big type, but this month's saving is ₹7,200 (pro-rated). The big number is the wrong one | First month: show this month's saving as the value, with "₹36,000 a month from next month" as the hint | S | ✓ |
| 5 | Wealth | "Per day 0/3" looks like a score | Value "—" with the hint "Shows after 3 expenses (0 of 3)" | S | ✓ |
| 6 | Wealth | "of ₹16,800 · from the day you joined" wraps awkwardly under the bar | Keep "of ₹16,800" on the right, and put "Counted from the day you joined" as a small caption on its own line | S | ✓ |
| 7 | Status / Stat shape | At level 1 the radar is a tiny dot in a big empty hexagon (sad empty state) | Add a caption under the radar: "Clear quests to grow your shape. Each quest feeds one stat." until any stat passes level 1 | S | ✓ |
| 8 | Status / Stats | Stat cards show only "1" and a thin bar, with no sense of progress | Add "x / 60 XP" under each bar | S | ✓ |
| 9 | All tabs | Hex colours in screens (ink and hero gradient stops) break the "colours only in theme" rule | Add `INK` and `HERO` gradients to `accents.ts` and use them everywhere | S | ✓ |
| 10 | Train / Wealth / Fuel / Status | The first-visit tip fades in and could stay half-faded on a tab mounted in the background | No entrance animation (routine content just appears); fade out on dismiss only | S | ✓ |
| 11 | Log workout | Quick add chips sit below the empty exercise card, so the fastest path is hidden below the fold | Move Quick add above the exercise cards | S | ✓ |
| 12 | Train | "0 sessions all time" and "0 kg" read as empty and sad on day one | Hint "Your first session counts" when there are no workouts yet | S | ✓ |
| 13 | Log money | Two titles ("Add transaction" in the header and "Where did it go?") | Keep it: the header names the screen, the question prompts the action. No change | — | — |
| 14 | Settings | "Version" row and "Check for updates" both show version info on web/dev | Fine on device, where "Check for updates" shows status. No change | — | — |
| 15 | Journal (empty) | Good: explains the AI journal clearly with one primary button | No change | — | — |

## Accessibility notes
- Contrast: body text `onSurfaceVariant` (#9896AE) on `surfaceContainer` (#12121C) is about 6.6:1, which passes AA.
- The tertiary gold on dark passes too. The faded tab hint (#10) was the only low-contrast case.
- Touch targets: check circles have 8 px hitSlop on a 30 px circle (about 46 px). The "Got it" button
  and the Next move row are ≥ 44 px. The water glasses tile is one large target.
- Screen-reader labels exist on the quest rows, the tour, the water tile and the toast.

## What works well
- Strong identity: each tab has its own glow colour, and the tier gradient on the level card.
- One primary action per tab hero (Start logging, Log a meal, Add transaction).
- Clear copy on the journal empty state and the spending check.
