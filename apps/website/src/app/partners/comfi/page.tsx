import type { Metadata } from "next";
import { ComfiCobrand, ComfiLanding } from "@/components/comfi-landing";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "Invoice discounting with Comfi | DocFlow",
  description: "Unlock working capital from your outstanding invoices with Comfi, DocFlow's partner for UAE businesses.",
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
