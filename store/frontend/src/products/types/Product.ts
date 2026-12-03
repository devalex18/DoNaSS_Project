export const DEPARTMENTS = ['Damas', 'Caballeros', 'Unisex'] as const;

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
