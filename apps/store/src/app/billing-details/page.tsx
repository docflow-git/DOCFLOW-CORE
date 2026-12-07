import type { Metadata } from "next";
import { BillingDetails } from "@/components/billing-details";

export const metadata: Metadata = { title: "Billing Details | DocFlow Store" };

export default function BillingDetailsPage() {
  return <BillingDetails />;
}
