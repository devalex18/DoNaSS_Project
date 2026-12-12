import { Variant } from '@prisma/client';
import {
  ProductWithRelations,
  searchActiveProducts,
  findFullCatalog,
  findProductBySku,
  findProductById,
  findDuplicateProduct,
  createProductRecord,
  updateProductWithAudit,
  deactivateProductRecord,
  reactivateProductRecord,
} from '../models/product.model';
import { DeactivationReason } from '../config/constants';
import { httpError } from '../config/httpError';
import {
  CatalogQuery,
  CreateProductInput,
  UpdateProductInput,
  SearchProductsQuery,
} from '../validators/product.validator';

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function prioritizeMatchingVariants(
  variants: Variant[],
  filters: Pick<SearchProductsQuery, 'size' | 'color'>
): Variant[] {
  const { size, color } = filters;
  if (!size && !color) {
    return variants;
  }

  const targetSize = size ? normalizeText(size) : undefined;
  const targetColor = color ? normalizeText(color) : undefined;
  const matching: Variant[] = [];
  const others: Variant[] = [];

  for (const variant of variants) {
    const matchesSize = !targetSize || normalizeText(variant.size) === targetSize;
    const matchesColor = !targetColor || normalizeText(variant.color).includes(targetColor);

    if (matchesSize && matchesColor) {
      matching.push(variant);
    } else {
      others.push(variant);
    }
  }

  return [...matching, ...others];
}

export async function searchCatalogProducts(
  filters: SearchProductsQuery
): Promise<ProductWithRelations[]> {
  const products = await searchActiveProducts(filters);

  const normalizedQ = filters.q ? normalizeText(filters.q) : '';
  const qTokens = normalizedQ ? normalizedQ.split(/\s+/) : [];
  const normalizedDepartment = filters.department ? normalizeText(filters.department) : '';
  const normalizedBrand = filters.brand ? normalizeText(filters.brand) : '';
  const normalizedSize = filters.size ? normalizeText(filters.size) : '';
  const normalizedColor = filters.color ? normalizeText(filters.color) : '';

  return products
    .filter((product) => {
      if (qTokens.length > 0) {
        const nameText = normalizeText(product.name);
        const skuText = normalizeText(product.sku);
        const matchesQ = qTokens.every(
          (token) => nameText.includes(token) || skuText.includes(token)
        );
        if (!matchesQ) return false;
      }

      if (normalizedDepartment) {
        if (normalizeText(product.department ?? '') !== normalizedDepartment) {
          return false;
        }
      }

      if (normalizedBrand) {
        if (!normalizeText(product.brand ?? '').includes(normalizedBrand)) {
          return false;
        }
      }

      if (normalizedSize || normalizedColor) {
        const hasMatchingVariant = product.variants.some((variant) => {
          const matchesSize = !normalizedSize || normalizeText(variant.size) === normalizedSize;
          const matchesColor = !normalizedColor || normalizeText(variant.color).includes(normalizedColor);
          return matchesSize && matchesColor;
        });
        if (!hasMatchingVariant) return false;
      }

      return true;
    })
    .map((product) => ({
      ...product,
      variants: prioritizeMatchingVariants(product.variants, {
        size: filters.size,
        color: filters.color,
      }),
    }));
}

export async function listFullCatalog(query: CatalogQuery): Promise<{
  items: ProductWithRelations[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const { items, total } = await findFullCatalog(query);
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  };
}

export async function getProductById(id: number): Promise<ProductWithRelations> {
  const product = await findProductById(id);
  if (!product) {
    throw httpError(404, 'Producto no encontrado');
  }
  return product;
}

export async function createProduct(data: CreateProductInput): Promise<ProductWithRelations> {
  const combinations = new Set<string>();
  for (const v of data.variants) {
    const key = `${v.size.toLowerCase()}-${v.color.toLowerCase()}`;
    if (combinations.has(key)) {
      throw httpError(409, 'No puedes repetir la misma combinación de talla y color');
    }
    combinations.add(key);
  }

  const existingSku = await findProductBySku(data.sku);
  if (existingSku) {
    throw httpError(409, 'Ya existe un producto con ese SKU');
  }

  const existing = await findDuplicateProduct(data.name, data.variants);
  if (existing) {
    throw httpError(409, 'Ya existe un producto con el mismo nombre, talla y color');
  }

  return createProductRecord(data);
}

export async function updateProduct(
  id: number,
  data: UpdateProductInput,
  userId: number | null
): Promise<ProductWithRelations> {
  const currentProduct = await findProductById(id);
  if (!currentProduct) {
    throw httpError(404, 'Producto no encontrado');
  }

  if (data.sku && data.sku !== currentProduct.sku?.toUpperCase()) {
    const existingSku = await findProductBySku(data.sku);
    if (existingSku && existingSku.id !== id) {
      throw httpError(409, 'Ya existe un producto con ese SKU');
    }
  }

  return updateProductWithAudit(id, currentProduct, data, userId);
}

export async function deactivateProduct(
  id: number,
  reason: DeactivationReason
): Promise<ProductWithRelations> {
  const product = await findProductById(id);
  if (!product) {
    throw httpError(404, 'Producto no encontrado');
  }
  if (!product.isActive) {
    throw httpError(409, 'El producto ya está inactivo');
  }

  return deactivateProductRecord(id, reason);
}

export async function reactivateProduct(id: number): Promise<ProductWithRelations> {
  const product = await findProductById(id);
  if (!product) {
    throw httpError(404, 'Producto no encontrado');
  }
  if (product.isActive) {
    throw httpError(409, 'El producto ya está activo');
  }

  return reactivateProductRecord(id);
}