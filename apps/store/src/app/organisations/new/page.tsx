import { Suspense } from "react";
import { CreateOrganisationPage } from "@/components/create-organisation";

export const metadata = { title: "Create your organisation | DocFlow" };

/** /organisations/new?return=<product>: shared by every product. Open to any signed-in user, even one who owns nothing yet. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <CreateOrganisationPage />
    </Suspense>
  );
}
