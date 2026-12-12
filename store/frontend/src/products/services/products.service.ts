import { client } from '../../conf/axios';
import type {
  CreateProductPayload,
  DeactivationReason,
  FullCatalogQuery,
  FullCatalogResponse,
  ProductItem,
  ProductSearchFilters,
  ProductSearchResponse,
  UpdateProductPayload,
} from '../types/Product';

export async function searchProducts(
  filters: ProductSearchFilters = {}
): Promise<ProductSearchResponse> {
  const params: Record<string, string> = {};

  if (filters.q?.trim()) params.q = filters.q.trim();
  if (filters.department?.trim()) params.department = filters.department.trim();
  if (filters.size?.trim()) params.size = filters.size.trim();
  if (filters.brand?.trim()) params.brand = filters.brand.trim();
  if (filters.color?.trim()) params.color = filters.color.trim();

  const response = await client.get<ProductSearchResponse>('/products', { params });
  return response.data;
}

export async function getFullCatalog(
  query: FullCatalogQuery = {}
): Promise<FullCatalogResponse> {
  const params: Record<string, string | number> = {};

  if (query.q?.trim()) params.q = query.q.trim();
  if (query.department?.trim()) params.department = query.department.trim();
  if (query.includeInactive !== undefined) {
    params.includeInactive = query.includeInactive ? 'true' : 'false';
  }
  if (query.page !== undefined) params.page = query.page;
  if (query.limit !== undefined) params.limit = query.limit;
  if (query.sortBy) params.sortBy = query.sortBy;
  if (query.sortOrder) params.sortOrder = query.sortOrder;

  const response = await client.get<FullCatalogResponse>('/products/catalog', { params });
  return response.data;
}

export async function getProductById(id: number): Promise<ProductItem> {
  const response = await client.get<ProductItem>(`/products/${id}`);
  return response.data;
}

export async function createProduct(payload: CreateProductPayload): Promise<ProductItem> {
  const response = await client.post<ProductItem>('/products', payload);
  return response.data;
}

export async function updateProduct(
  id: number,
  payload: UpdateProductPayload
): Promise<ProductItem> {
  const response = await client.patch<ProductItem>(`/products/${id}`, payload);
  return response.data;
}

export async function deactivateProduct(
  id: number,
  reason: DeactivationReason
): Promise<ProductItem> {
  const response = await client.patch<ProductItem>(`/products/${id}/deactivate`, { reason });
  return response.data;
}

export async function reactivateProduct(id: number): Promise<ProductItem> {
  const response = await client.patch<ProductItem>(`/products/${id}/reactivate`);
  return response.data;
}