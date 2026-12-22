import { redirect } from "next/navigation";

/** Plans and add-ons are now chosen on one page, read from the live catalogue. */
export default function Page() {
  redirect("/products/kyb");
}
