/** The billing pages that live in the dashboard, by sidebar item. */
export const BILLING_SECTIONS = {
  subscriptions: "Subscriptions",
  invoices: "Invoices",
  rewards: "Cashback & Rewards",
  notifications: "Notifications",
  settings: "Settings",
} as const;
export type BillingSectionId = keyof typeof BILLING_SECTIONS;
