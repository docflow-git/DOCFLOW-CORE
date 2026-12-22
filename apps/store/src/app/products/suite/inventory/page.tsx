import { redirect } from "next/navigation";

/** Plans and modules are now chosen on one page, read from the live catalogue. */
export default function Page() {
  redirect("/products/suite");
}
