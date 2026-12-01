import { Host, TimePickerDialog } from '@expo/ui/jetpack-compose';

import { useTheme } from '@/theme';

/**
 * Android's Material clock: a round dial the user drags the hand around, with a keyboard switch.
 * Rendered only while open; it calls onClose after a pick or a dismiss.
 */
export function ClockDialog({ open, minutes, onPick, onClose }: { open: boolean; minutes: number; onPick: (minutes: number) => void; onClose: () => void }) {
  const c = useTheme();
  if (!open) return null;
  const start = new Date();
  start.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return (
    <Host style={{ position: 'absolute', width: 1, height: 1 }}>
      <TimePickerDialog
        initialDate={start.toISOString()}
        is24Hour
        confirmButtonLabel="Set"
        dismissButtonLabel="Cancel"
        color={c.accent}
        elementColors={{ selectorColor: c.accent, clockDialSelectedContentColor: c.onSurface, timeSelectorSelectedContainerColor: c.accentSoft, timeSelectorSelectedContentColor: c.accentText, periodSelectorSelectedContainerColor: c.accentSoft, periodSelectorSelectedContentColor: c.accentText }}
        onDateSelected={(d) => {
          onPick(d.getHours() * 60 + d.getMinutes());
          onClose();
        }}
        onDismissRequest={onClose}
      />
    </Host>
  );
}

/** Android opens the clock dial; the inline stepper is not needed there. */
export const HAS_CLOCK_DIAL = true;
