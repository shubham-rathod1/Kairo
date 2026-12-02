/**
 * What to tell the user when a Google Play purchase fails. Pure (no native imports) so it can be tested.
 * Codes are RevenueCat's PURCHASES_ERROR_CODE values, which are strings of numbers.
 */
export type PurchaseOutcome = 'cancelled' | 'pending' | 'owned' | { message: string };

const CODES = {
  cancelled: '1',
  store: '2',
  notAllowed: '3',
  invalid: '4',
  unavailable: '5',
  owned: '6',
  inUse: '7',
  network: '10',
  inUseOther: '13',
  busy: '15',
  pending: '20',
  offline: '35',
} as const;

export function purchaseOutcome(err: { userCancelled?: boolean | null; code?: string | number } | null | undefined): PurchaseOutcome {
  const code = err?.code === undefined ? '' : String(err.code);
  if (err?.userCancelled || code === CODES.cancelled) return 'cancelled';
  if (code === CODES.pending) return 'pending';
  if (code === CODES.owned) return 'owned';
  switch (code) {
    case CODES.network:
    case CODES.offline:
      return { message: 'No internet connection. You have not been charged. Try again when you are back online.' };
    case CODES.notAllowed:
      return { message: 'Purchases are turned off on this device or for this Google account. Check Google Play and try again.' };
    case CODES.unavailable:
      return { message: 'This plan is not available in your country yet. You have not been charged.' };
    case CODES.invalid:
      return { message: 'Google Play could not use this payment method. Try another one in the store sheet.' };
    case CODES.inUse:
    case CODES.inUseOther:
      return { message: 'This Google account already pays for Kairo Pro on another Kairo account. Sign in to that account, or use another Google account.' };
    case CODES.busy:
      return { message: 'A purchase is already in progress. Wait a moment and check again.' };
    case CODES.store:
      return { message: 'Google Play had a problem. You have not been charged. Try again in a minute.' };
    default:
      return { message: 'The purchase did not go through. You have not been charged.' };
  }
}

/** Google Play's subscription page for this app, used when RevenueCat has no management link yet. */
export function playSubscriptionsUrl(packageName: string, productId?: string): string {
  const q = productId ? `sku=${encodeURIComponent(productId.split(':')[0])}&package=${encodeURIComponent(packageName)}` : `package=${encodeURIComponent(packageName)}`;
  return `https://play.google.com/store/account/subscriptions?${q}`;
}
