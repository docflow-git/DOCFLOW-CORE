import { ProductPage } from "@/components/purchase/product-page";

export const metadata = { title: "DocFlow KYB | My DocFlow" };

export default function Page() {
  return <ProductPage code="kyb" fallbackName="DocFlow KYB" />;
}
