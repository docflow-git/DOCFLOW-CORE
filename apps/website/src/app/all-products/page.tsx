import type { Metadata } from "next";
import { AllProducts } from "@/components/all-products";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { TrustedBy } from "@/components/trusted-by";

export const metadata: Metadata = {
  title: "All products | DocFlow",
  description: "Every DocFlow product in one place."
};

export default function AllProductsPage() {
  return (
    <>
      <Navbar />
      <main>
        <AllProducts />
        <TrustedBy />
      </main>
      <Footer />
    </>
  );
}
