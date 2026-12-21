import { ProductPage } from "@/components/purchase/product-page";

export const metadata = { title: "DocFlow E-invoicing | My DocFlow" };

export default function Page() {
  return <ProductPage code="einvoice" fallbackName="DocFlow E-invoicing" />;
}
