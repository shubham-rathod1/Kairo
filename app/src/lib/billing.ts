import Constants from 'expo-constants';
import Purchases, { LOG_LEVEL, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { api } from '@/lib/api';
import { persistStorage } from '@/lib/persist-storage';
import { playSubscriptionsUrl, purchaseOutcome, type Renewal } from '@/lib/purchase-result';

/**
 * Kairo Pro through RevenueCat: Google Play Billing on Android today, the App Store on iOS later with the
 * same code (only a second public key). The server decides who has Pro; the app only asks it.
 *
 * EXPO_PUBLIC_REVENUECAT_ANDROID_KEY / EXPO_PUBLIC_REVENUECAT_IOS_KEY: RevenueCat public SDK keys (safe in the app).
 */
const KEY = process.env.EXPO_OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_OS === 'android' ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY : undefined;

export const storeAvailable = Boolean(KEY);

/** RevenueCat entitlement that means Pro (same as the server's REVENUECAT_ENTITLEMENT). */
const ENTITLEMENT = 'pro';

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
      Purchases.addCustomerInfoUpdateListener(onCustomerInfo);
    } else {
      await Purchases.logIn(userId);
    }
    configuredFor = userId;
  } catch {
    // Store unavailable (emulator without Play, old Play services): Pro just can't be bought here.
  }
}

/**
 * RevenueCat tells us when the store changes this user's purchases: a pending UPI or cash payment
 * that went through later, a renewal, or a purchase made on another phone. When the store says Pro
 * but the server doesn't know yet, ask the server to check (it reads RevenueCat itself).
 */
function onCustomerInfo(info: CustomerInfo) {
  const storePro = Boolean(info.entitlements.active[ENTITLEMENT]);
  const serverPro = useBilling.getState().access?.tier === 'pro';
  if (storePro !== serverPro) void useBilling.getState().sync().catch(() => {});
}

/** Where to manage or cancel the subscription: RevenueCat's link, else Google Play's page for this app. */
export async function manageSubscriptionUrl(): Promise<string> {
  const pkg = Constants.expoConfig?.android?.package ?? 'com.nitara.kairo';
  try {
    const info = await Purchases.getCustomerInfo();
    return info.managementURL ?? playSubscriptionsUrl(pkg, info.entitlements.active[ENTITLEMENT]?.productIdentifier);
  } catch {
    return playSubscriptionsUrl(pkg);
  }
}

/** Is the running subscription set to renew, or stuck on a failed payment? Null when the store has no subscription to report. */
export async function loadRenewal(): Promise<Renewal | null> {
  if (!configuredFor) return null;
  try {
    const e = (await Purchases.getCustomerInfo()).entitlements.active[ENTITLEMENT];
    return e ? { willRenew: e.willRenew, billingIssue: Boolean(e.billingIssueDetectedAt) } : null;
  } catch {
    return null;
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
  /** Ask the server to re-read the store now (after a purchase or restore). */
  sync: () => Promise<Access>;
  /** Buy a plan. Resolves 'cancelled' when the user backs out of the store sheet; throws with a message to show. */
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
        sync,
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
            const out = purchaseOutcome(e as { userCancelled?: boolean | null; code?: string });
            if (out === 'cancelled' || out === 'pending') return out;
            if (out === 'owned') {
              // Already paid on this Google account: bring it back instead of failing.
              await Purchases.restorePurchases();
            } else {
              throw new Error(out.message);
            }
          }
          // Paid; if our server can't be reached right now, the listener and the next app start finish the job.
          const access = await sync().catch(() => null);
          return access?.tier === 'pro' ? 'ok' : 'pending';
        },
        restore: async () => {
          await Purchases.restorePurchases();
          return sync();
        },
        reset: () => set({ access: null }),
      };
    },
    { name: 'kairo-billing', storage: persistStorage(), version: 1, partialize: (s) => ({ access: s.access }) },
  ),
);

/** Days left in the AI trial, or null when not in a trial. */
export function trialDaysLeft(a: Access | null): number | null {
  if (a?.tier !== 'trial') return null;
  return Math.max(0, Math.ceil((new Date(a.trialEndsAt).getTime() - Date.now()) / 86_400_000));
}
