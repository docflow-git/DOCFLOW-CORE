import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { SuiteLanding } from "@/components/suite-landing";

export const metadata: Metadata = {
  title: "DocFlow Suite plans and prices | DocFlow",
  description: "Accounting, UAE VAT and operations in one platform. Plans from 79 AED a month."
};

export default function SuitePage() {
  return (
    <>
      <Navbar />
      <main>
        <SuiteLanding />
      </main>
      <Footer />
    </>
  );
}
