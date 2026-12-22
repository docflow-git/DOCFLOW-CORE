import { ProductPage } from "@/components/purchase/product-page";

export const metadata = { title: "DocFlow Suite | My DocFlow" };

export default function Page() {
  return <ProductPage code="suite" fallbackName="DocFlow Suite" />;
}
