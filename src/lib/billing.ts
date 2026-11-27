import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';

/**
 * Kairo Pro through RevenueCat: Google Play Billing on Android today, the App Store on iOS later with the
 * same code (only a second public key). The server decides who has Pro; the app only asks it.
 *
 * EXPO_PUBLIC_REVENUECAT_ANDROID_KEY / EXPO_PUBLIC_REVENUECAT_IOS_KEY: RevenueCat public SDK keys (safe in the app).
 */
const KEY = process.env.EXPO_OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_OS === 'android' ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY : undefined;

export const storeAvailable = Boolean(KEY);

/** Mirror of kairo-api/src/billing/access.ts. */
export type Access = { tier: 'trial' | 'pro' | 'free'; trialEndsAt: string; proUntil: string | null; store: string | null };

export type Plan = { id: string; title: string; price: string; perMonth: string | null; period: 'month' | 'year' | 'other'; pkg: PurchasesPackage };

let configuredFor: string | null = null;

/** Point RevenueCat at this Kairo user, so purchases are tied to the account, not the phone. */
export async function startBilling(userId: string) {
  if (!KEY || configuredFor === userId) return;
  try {
    if (!configuredFor) {
      if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
      Purchases.configure({ apiKey: KEY, appUserID: userId });
    } else {
      await Purchases.logIn(userId);
    }
    configuredFor = userId;
  } catch {
    // Store unavailable (emulator without Play, old Play services): Pro just can't be bought here.
  }
}

export async function stopBilling() {
  if (!configuredFor) return;
  configuredFor = null;
  await Purchases.logOut().catch(() => {});
}

export async function loadPlans(): Promise<Plan[]> {
  if (!configuredFor) return [];
  const offerings = await Purchases.getOfferings();
  return (offerings.current?.availablePackages ?? []).map((pkg) => {
    const p = pkg.product;
    const period = pkg.packageType === 'MONTHLY' ? 'month' : pkg.packageType === 'ANNUAL' ? 'year' : 'other';
    return {
      id: pkg.identifier,
      title: period === 'month' ? 'Monthly' : period === 'year' ? 'Yearly' : p.title,
      price: p.priceString,
      perMonth: period === 'year' && p.pricePerMonthString ? p.pricePerMonthString : null,
      period,
      pkg,
    };
  });
}

type Billing = {
  access: Access | null;
  /** Ask the server who this user is: trial, Pro or free. */
  refresh: () => Promise<Access | null>;
  /** Buy a plan. Resolves 'cancelled' when the user backs out of the store sheet. */
  buy: (plan: Plan) => Promise<'ok' | 'cancelled' | 'pending'>;
  restore: () => Promise<Access | null>;
  reset: () => void;
};

export const useBilling = create<Billing>()(
  persist(
    (set, get) => {
      const sync = async () => {
        const { access } = await api<{ access: Access }>('/v1/billing/sync', { method: 'POST' });
        set({ access });
        return access;
      };
      return {
        access: null,
        refresh: async () => {
          try {
            const { access } = await api<{ access: Access }>('/v1/billing/status');
            set({ access });
            return access;
          } catch {
            return get().access;
          }
        },
        buy: async (plan) => {
          try {
            await Purchases.purchasePackage(plan.pkg);
          } catch (e) {
            const err = e as { userCancelled?: boolean | null; code?: string };
            if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
            if (err.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
            throw e;
          }
          const access = await sync();
          return access.tier === 'pro' ? 'ok' : 'pending';
        },
        restore: async () => {
          await Purchases.restorePurchases();
          return sync();
        },
        reset: () => set({ access: null }),
      };
    },
    { name: 'kairo-billing', storage: createJSONStorage(() => kvStorage), version: 1, partialize: (s) => ({ access: s.access }) },
  ),
);

/** Days left in the AI trial, or null when not in a trial. */
export function trialDaysLeft(a: Access | null): number | null {
  if (a?.tier !== 'trial') return null;
  return Math.max(0, Math.ceil((new Date(a.trialEndsAt).getTime() - Date.now()) / 86_400_000));
}
