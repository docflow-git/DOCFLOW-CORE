export type PublicProduct = {
  code: string;
  name: string;
  tagline: string;
  category: "compliance" | "finance" | "sales" | "operations";
  iconUrl: string | null;
  appUrl: string;
  status: "active" | "coming_soon";
  defaultTrialDays: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4101/api";

/** Public endpoint, no token. Responses are wrapped as { data, meta } by the API. */
export async function fetchProducts(signal?: AbortSignal): Promise<PublicProduct[]> {
  const res = await fetch(`${API_URL}/v1/products`, { signal });
  if (!res.ok) throw new Error(`Could not load products (${res.status})`);
  const json = (await res.json()) as { data: PublicProduct[] };
  return json.data;
}
