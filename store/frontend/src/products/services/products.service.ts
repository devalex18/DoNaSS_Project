import { client } from '../../conf/axios';
import type { ProductSearchFilters, ProductSearchResponse } from '../types/Product';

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
