export const DEPARTMENTS = ['Damas', 'Caballeros', 'Unisex'] as const;

export type DeactivationReason = 'sin_surtido' | 'baja_demanda' | 'otro';

export const DEACTIVATION_REASON_LABELS: Record<DeactivationReason, string> = {
  sin_surtido: 'Sin surtido del proveedor',
  baja_demanda: 'Baja demanda',
  otro: 'Otro',
};

export interface SupplierSummary {
  id: number;
  name: string;
  phone: string | null;
  isActive: boolean;
}

export interface ProductVariant {
  id: number;
  size: string;
  color: string;
  stock: number;
  reservedStock: number;
  availableStock: number;
}

export interface ProductItem {
  id: number;
  sku: string;
  name: string;
  brand: string | null;
  category: string | null;
  department: string | null;
  price: number;
  minStock: number;
  isActive: boolean;
  totalStock: number;
  totalAvailableStock: number;
  variants: ProductVariant[];
  supplierId?: number | null;
  supplier?: SupplierSummary | null;
  deactivationReason?: string | null;
  deactivatedAt?: string | null;
}

export interface ProductSearchFilters {
  q?: string;
  department?: string;
  size?: string;
  brand?: string;
  color?: string;
}

export interface ProductSearchResponse {
  data: ProductItem[];
  message?: string;
}

export type CatalogSortField =
  | 'id'
  | 'sku'
  | 'name'
  | 'department'
  | 'brand'
  | 'category'
  | 'price'
  | 'minStock'
  | 'isActive'
  | 'supplier'
  | 'totalStock';

export type SortOrder = 'asc' | 'desc';

export interface FullCatalogQuery {
  q?: string;
  department?: string;
  includeInactive?: boolean;
  page?: number;
  limit?: number;
  sortBy?: CatalogSortField;
  sortOrder?: SortOrder;
}

export interface CatalogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface FullCatalogResponse {
  items: ProductItem[];
  pagination: CatalogPagination;
}

export interface ProductVariantInput {
  id?: number;
  size: string;
  color: string;
  stock: number;
}

export interface CreateProductPayload {
  sku: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  department?: string | null;
  price: number;
  minStock: number;
  variants: Array<{ size: string; color: string; stock: number }>;
}

export interface UpdateProductPayload {
  sku?: string;
  name?: string;
  brand?: string | null;
  category?: string | null;
  department?: string | null;
  price?: number;
  minStock?: number;
  variants?: ProductVariantInput[];
}
