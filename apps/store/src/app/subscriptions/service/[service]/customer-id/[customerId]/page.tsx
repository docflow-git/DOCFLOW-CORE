import { SubscriptionView } from "@/components/subscription-view";

type Params = Promise<{ service: string; customerId: string }>;


export default async function SubscriptionPage({ params }: { params: Params }) {
  const { service, customerId } = await params;

  console.log(service , customerId)
  return <SubscriptionView service={decodeURIComponent(service)} customerId={decodeURIComponent(customerId)} />;
}
