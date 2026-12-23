import type { Metadata } from "next";
import { ComfiCobrand, ComfiLanding } from "@/components/comfi-landing";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "Invoice financing with Comfi | DocFlow",
  description: "Use eligible unpaid invoices to access working capital with Comfi, DocFlow's financing partner for UAE businesses.",
};

export default function ComfiPage() {
  return (
    <>
      <Navbar
        logo={<ComfiCobrand />}
        hideLanguage
        links={[
          { label: "How it works", href: "#how-it-works" },
          { label: "Eligibility", href: "#eligibility" },
          { label: "FAQ", href: "#faqs" },
        ]}
      />
      <main>
        <ComfiLanding />
      </main>
      <Footer />
    </>
  );
}
