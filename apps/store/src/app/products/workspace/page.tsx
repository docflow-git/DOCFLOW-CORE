import { ProductPage } from "@/components/purchase/product-page";

export const metadata = { title: "DocFlow Workspace | My DocFlow" };

export default function Page() {
  return <ProductPage code="workspace" fallbackName="DocFlow Workspace" />;
}
