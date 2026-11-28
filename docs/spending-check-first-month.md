# Spending check: first-month projection fix (write-up, not built)

## The problem

Since commit 18886fd, the app pro-rates the budget for the month the user joined.
Joining on the 21st of a 30-day month gives a budget of (income − saving) × 10/30.
The app also sends the spending check a pro-rated `income` and `saveTarget`, so the
check's `budget` matches the Wealth screen.

The server still works out the pace as if the user had been here since the 1st.
In `api/src/money/insight.ts`, `factsOf`:

```ts
const projected = Math.round((spent / s.dayOfMonth) * s.daysInMonth);
```

Take a user who joined on the 21st, with a 30-day month and today being the 25th.
They have spent 5,000 over 5 days. The server divides by 25 days and multiplies by 30,
which projects 6,000. Their real pace is 1,000 a day for the 10 days they are here,
which projects 10,000. So the check says "on track" far too easily in the first month.
`daysLeft` and `perDayLeft` are already right, because they count from today.

## The change

### 1. Schema: accept an optional start day (`api/src/money/insight.ts`)

Add to `SpendingSchema`:

```ts
/** Day of the month the user started (1-31), only in the month they joined. Missing = 1. */
startDay: z.number().int().min(1).max(31).optional(),
```

It is optional, so older app builds that don't send it keep today's behaviour.

The server could work it out itself from `users.created_at`, or from the first synced
transaction. I recommend the app sending it, for three reasons:

- The app already has the exact start day it uses for the budget: the earliest of
  `planCreatedAt`, the account's `createdAt` and the first transaction. Sending it keeps
  the budget and the projection on the same window.
- Transactions may not have synced yet when the check runs.
- The route doesn't need an extra query.

### 2. Projection over the days the user has actually been here (`factsOf`)

```ts
const start = Math.min(s.startDay ?? 1, s.dayOfMonth);   // never after today
const elapsed = s.dayOfMonth - start + 1;                 // days here so far, counting today
const window = s.daysInMonth - start + 1;                 // days here this month
const projected = Math.round((spent / elapsed) * window);
```

With `startDay` missing (or 1), this is exactly today's formula. Leave these as they are:

- `budget`, because the app already sends pro-rated income and saving.
- `daysLeft` and `perDayLeft`.
- `savedSoFar`.
- `allowedNumbers`: `projected` is already in the list, so the guardrail that the
  model "may not invent numbers" still holds.

### 3. App: send it (`app/src/store/money.ts` and `app/src/components/money-check.tsx`)

- Give `MoneyCheck` a new prop `startDay?: number`. In `wealth.tsx`, pass
  `share < 1 ? Number(start.slice(8, 10)) : undefined`.
- In `useMoney.check`, add `startDay` to the JSON body.
- Optionally, add it to `spendingBasis`, so an old read shows as stale if the start
  day changes. It changes at most once, so this is not required.

This is a JS-only app change, so an EAS Update is enough.

### 4. Tests

- `api/src/money/insight.test.ts` (unit, no database):
  - With no `startDay`: same facts as today. The existing case gives projected 45,000.
  - `startDay: 21`, `dayOfMonth: 25`, `daysInMonth: 30`, spent 5,000: projected is
    10,000, and `onTrack` reflects that against the budget.
  - `startDay` later than `dayOfMonth` (a bad clock or a timezone edge) is clamped
    to today, so there is no division by zero or a negative day count.
  - `startDay: 1` is the same as no `startDay`.
- `api/test/money.test.ts` (route, needs the kairo-db docker database):
  - A POST with `startDay` returns `facts.projected` for the shorter window.
  - `startDay: 0` or `startDay: 32` returns 400.
- App: optionally, a `node --test` case in `app/test/ledger.test.ts`, if the start-day
  number is taken out into a helper.

### 5. Deploy

This is a server change, so it needs the VPS (173.212.201.56, a test server), and
**the owner must approve the deploy in the project thread first**:

1. rsync `api/` to `/opt/kairo-api`.
2. On the server, `docker compose --profile ip up -d --build --no-deps api`.
3. Check: `/health`, then one spending check from the app.

The order of server and app releases doesn't matter. The field is optional, so the new
server works with the old app, and an old server just ignores the extra field. That
holds only while `SpendingSchema` is a plain `z.object`, which strips unknown keys. If it
is ever made `.strict()`, deploy the server first.
