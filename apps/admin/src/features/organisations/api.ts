import { apiRequest } from '@/shared/lib/api';
import type { Organisation } from '@/shared/lib/mock-data';

/** One item of GET /api/v1/admin/organisations. */
interface ApiOrganisation {
  id: string;
  publicCode: string;
  name: string;
  trnVerified: boolean;
  owner: { id: string; email: string; name: string | null };
  status: Organisation['status'];
  subscriptions: { total: number; active: number };
  products: Organisation['products'];
  firstProduct: Organisation['firstProduct'];
  productCodes: string[];
  createdAt: string;
}
interface ApiPage { items: ApiOrganisation[]; totalPages: number }

const dateText = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function toOrganisation(o: ApiOrganisation): Organisation {
  return {
    id: o.id,
    code: o.publicCode,
    name: o.name,
    owner: o.owner.name ?? o.owner.email,
    ownerId: o.owner.id,
    ownerEmail: o.owner.email,
    subscriptions: o.subscriptions.total,
    activeSubscriptions: o.subscriptions.active,
    products: o.products,
    firstProduct: o.firstProduct,
    productCodes: o.productCodes ?? [],
    trnVerified: o.trnVerified,
    status: o.status,
    created: dateText(o.createdAt),
  };
}

const PAGE_SIZE = 100; // the API's maximum

/** Every organisation (the screens search them in the browser), fetched page by page. */
export async function listOrganisations(): Promise<Organisation[]> {
  const all: Organisation[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await apiRequest<ApiPage>(`/api/v1/admin/organisations?page=${page}&limit=${PAGE_SIZE}`);
    all.push(...r.items.map(toOrganisation));
    if (page >= r.totalPages) break;
  }
  return all;
}
