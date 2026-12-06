import { PaymentView } from "@/components/payment-view";

type Params = Promise<{ service: string; customerId: string }>;
type Search = Promise<{ plan?: string }>;

/** /subscriptions/service/:service/customer-id/:customerId/payment?plan=<planId> */
export default async function PaymentPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { service, customerId } = await params;
  const { plan } = await searchParams;
  return <PaymentView service={decodeURIComponent(service)} customerId={decodeURIComponent(customerId)} planId={plan ?? ""} />;
}
