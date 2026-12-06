import { SuccessView } from "@/components/success-view";

type Params = Promise<{ service: string; customerId: string }>;

/** Stripe sends the customer here after paying: .../success?session_id=cs_... */
export default async function SuccessPage({ params }: { params: Params }) {
  const { service } = await params;
  return <SuccessView service={decodeURIComponent(service)} />;
}
