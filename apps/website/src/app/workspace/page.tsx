import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { WorkspaceLanding } from "@/components/workspace-landing";

export const metadata: Metadata = {
  title: "DocFlow Workspace plans and prices | DocFlow",
  description: "CRM and sales software for UAE businesses. One plan at 600 AED + VAT a month."
};

export default function WorkspacePage() {
  return (
    <>
      <Navbar />
      <main>
        <WorkspaceLanding />
      </main>
      <Footer />
    </>
  );
}
