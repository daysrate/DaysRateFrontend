export type Price = { id: number; interval: "MONTHLY" | "QUARTERLY" | "ANNUAL" | "CUSTOM"; currency: string; amount: string };

export type AvailablePlan = {
  code: string;
  name: string;
  description: string;
  version: { number: number; trial_eligible: boolean; trial_days: number; grace_days: number; prices: Price[] };
};

export type SubscriptionStatus = "DRAFT" | "PENDING_PAYMENT" | "TRIAL" | "ACTIVE" | "PAST_DUE" | "SUSPENDED" | "CANCELLED" | "EXPIRED";

export type Subscription = {
  id: number;
  plan: string;
  plan_name: string;
  origin: "SELF_SERVICE" | "CONTRACT";
  status: SubscriptionStatus;
  interval: Price["interval"];
  amount: string;
  currency: string;
  trial_ends_at: string | null;
  current_period_end: string | null;
  grace_until: string | null;
  cancel_at_period_end: boolean;
  pending_plan: string | null;
  history: { event: string; status: string; at: string }[];
};

export type SubscriptionResponse = {
  subscription: Subscription | null;
  entitlements: { source: string; plan: string | null; in_grace: boolean; grace_until: string | null };
  online_payment_enabled: boolean;
  payment_providers: PaymentProvider[];
};

export type PaymentProvider = "stripe" | "paystack";
export const PROVIDER_LABEL: Record<PaymentProvider, string> = { stripe: "Pay by card (Stripe)", paystack: "Pay with Paystack" };

export type Invoice = {
  id: number;
  number: string;
  status: "OPEN" | "PAID" | "VOID";
  description: string;
  currency: string;
  amount: string;
  period_end: string | null;
  issued_at: string;
  due_at: string;
  paid_at: string | null;
  payment_reference: string;
  paid_via: string;
  void_reason: string;
};

/** What each status means to the institution, in plain words. Only the backend decides; this is wording. */
export const SUBSCRIPTION_INFO: Record<SubscriptionStatus, { label: string; tone: "neutral" | "info" | "good" | "warn" | "bad"; help: string }> = {
  DRAFT: { label: "Being set up", tone: "neutral", help: "Days Rate is setting up this subscription." },
  PENDING_PAYMENT: { label: "Awaiting payment", tone: "warn", help: "Paid features start once Days Rate has confirmed your payment. Returning from a payment page does not start them by itself." },
  TRIAL: { label: "Trial", tone: "info", help: "Paid features are on until the trial ends." },
  ACTIVE: { label: "Active", tone: "good", help: "Paid features are on." },
  PAST_DUE: { label: "Payment overdue", tone: "warn", help: "Paid features stay on until the end of the grace period. Pay the open invoice to keep them." },
  SUSPENDED: { label: "Suspended", tone: "bad", help: "Paid features are off. Your listing and verification are not affected. Contact Days Rate." },
  CANCELLED: { label: "Cancelled", tone: "neutral", help: "This subscription has ended. Your listing and rates are not affected." },
  EXPIRED: { label: "Ended", tone: "neutral", help: "This subscription has ended. Your listing and rates are not affected." },
};

export const INTERVAL_LABEL: Record<Price["interval"], string> = { MONTHLY: "month", QUARTERLY: "quarter", ANNUAL: "year", CUSTOM: "agreed period" };
