/** iOS and web have no Material clock dial: the time row shows an inline stepper instead (see TimeFields). */
export function ClockDialog(_: { open: boolean; minutes: number; onPick: (minutes: number) => void; onClose: () => void }) {
  return null;
}

export const HAS_CLOCK_DIAL = false;
