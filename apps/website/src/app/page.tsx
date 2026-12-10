import { redirect } from "next/navigation";

/** There is no home page yet: the site starts at the product list. Temporary (307), so a real home page can replace it later. */
export default function HomePage() {
  redirect("/all-products");
}
