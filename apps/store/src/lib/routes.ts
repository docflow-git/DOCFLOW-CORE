/** Base path of the checkout flow for one service + customer. */
export const checkoutBase = (service: string, customerId: string) =>
  `/subscriptions/service/${encodeURIComponent(service)}/customer-id/${encodeURIComponent(customerId)}`;
