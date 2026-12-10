import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { KybLanding } from "@/components/kyb-landing";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "DocFlow KYB plans and prices | DocFlow",
  description: "Onboard customers and suppliers, check who stands behind them and screen for risk. KYB Core from 42 AED + VAT a month."
};

export default function KybPage() {
  return (
    <>
      <Navbar />
      <main>
        <KybLanding />
      </main>
      <Footer />
    </>
  );
}
