import { ProductPage } from "@/components/purchase/product-page";

export const metadata = { title: "Product | My DocFlow" };

/** Any other product Core publishes (for example Forms) gets the same catalogue-driven page. */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ProductPage code={code} fallbackName="Product" />;
}
