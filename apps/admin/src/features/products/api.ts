import { apiRequest } from '@/shared/lib/api';
import type { Product as BaseProduct, ProductStatus } from '@/shared/lib/mock-data';

export type ProductCategory = 'compliance' | 'finance' | 'sales' | 'operations';
export const categories: ProductCategory[] = ['compliance', 'finance', 'sales', 'operations'];

/** A product as the admin API returns it. `id` mirrors `code` so list helpers work. */
export interface Product extends BaseProduct {
  category: ProductCategory;
  appUrl: string;
  keycloakClientId: string | null;
  iconUrl: string | null;
  defaultTrialDays: number;
  requiresVerifiedTrn: boolean;
}

export interface ProductInput {
  name: string;
  tagline: string;
  category: ProductCategory;
  appUrl: string;
  status: ProductStatus;
  defaultTrialDays: number;
  requiresVerifiedTrn: boolean;
  keycloakClientId: string | null;
  iconUrl: string | null;
}

const BASE = '/api/v1/admin/products';
const withId = (p: Omit<Product, 'id'>): Product => ({ ...p, id: p.code });

export const listProducts = async () => (await apiRequest<Omit<Product, 'id'>[]>(BASE)).map(withId);
export const createProduct = async (input: ProductInput & { code: string }) => withId(await apiRequest(BASE, { method: 'POST', json: input }));
export const updateProduct = async (code: string, input: Partial<ProductInput>) => withId(await apiRequest(`${BASE}/${code}`, { method: 'PATCH', json: input }));

export const LOGO_MAX_BYTES = 1024 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Uploads a logo (PNG/JPG/WebP, max 1 MB) and returns the URL to save as the product's iconUrl. */
export const uploadProductLogo = async (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return (await apiRequest<{ url: string }>(`${BASE}/logo`, { method: 'POST', body: form })).url;
};
