import type { Metadata } from "next";
import { TransactionHistory } from "@/components/transaction-history";

export const metadata: Metadata = { title: "Transaction History | DocFlow Store" };

export default function TransactionHistoryPage() {
  return <TransactionHistory />;
}
