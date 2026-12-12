import { z } from 'zod';
import { DEACTIVATION_REASONS } from '../config/constants';

const noHtml = (val: string): boolean => !/<[^>]*>/g.test(val);

const skuSchema = z
  .string({
    required_error: 'El SKU es obligatorio',
    invalid_type_error: 'El SKU debe ser texto',
  })
  .trim()
  .toUpperCase()
  .superRefine((val, ctx) => {
    if (val.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El SKU es obligatorio',
      });
      return;
    }
    if (val.length < 2 || val.length > 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El SKU debe tener entre 2 y 50 caracteres',
      });
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(val)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El SKU solo puede contener letras, números, guiones y guion bajo',
      });
    }
  });

const optionalFilterString = (maxLength: number) => z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z
    .string()
    .trim()
    .max(maxLength, `Máximo ${maxLength} caracteres`)
    .refine(noHtml, 'Sin etiquetas HTML')
    .optional()
);

const variantSchema = z
  .object({
    size: z
      .string({ required_error: 'La talla es obligatoria' })
      .trim()
      .min(1, 'La talla es obligatoria')
      .max(30)
      .refine(noHtml, 'Sin etiquetas HTML'),
    color: z
      .string({ required_error: 'El color es obligatorio' })
      .trim()
      .min(1, 'El color es obligatorio')
      .max(30)
      .refine(noHtml, 'Sin etiquetas HTML'),
    stock: z
      .number({
        required_error: 'El stock es obligatorio',
        invalid_type_error: 'El stock debe ser numérico',
      })
      .int('El stock debe ser entero')
      .min(0, 'El stock no puede ser negativo'),
  })
  .strict();

export const createProductSchema = z
  .object({
    sku: skuSchema,
    name: z
      .string({ required_error: 'El nombre del producto es obligatorio' })
      .trim()
      .min(2, 'El nombre debe tener entre 2 y 100 caracteres')
      .max(100)
      .refine(noHtml, 'Sin etiquetas HTML'),
    brand: z.string().trim().max(50).refine(noHtml, 'Sin etiquetas HTML').nullable().optional(),
    category: z.string().trim().max(50).refine(noHtml, 'Sin etiquetas HTML').nullable().optional(),
    department: z.string().trim().max(50).refine(noHtml, 'Sin etiquetas HTML').nullable().optional(),
    price: z
      .number({
        required_error: 'El precio es obligatorio',
        invalid_type_error: 'El precio debe ser numérico',
      })
      .positive('El precio debe ser mayor a 0'),
    minStock: z.number().int().min(0, 'El stock mínimo no puede ser negativo').default(0),
    supplierId: z.number().int().positive().nullable().optional(),
    variants: z.array(variantSchema).min(1, 'Debes registrar al menos una variante'),
  })
  .strict();

const updateVariantSchema = z
  .object({
    id: z.number().int().positive().optional(),
    size: z
      .string({ required_error: 'La talla es obligatoria' })
      .trim()
      .min(1, 'La talla es obligatoria')
      .max(30)
      .refine(noHtml, 'Sin etiquetas HTML'),
    color: z
      .string({ required_error: 'El color es obligatorio' })
      .trim()
      .min(1, 'El color es obligatorio')
      .max(30)
      .refine(noHtml, 'Sin etiquetas HTML'),
    stock: z
      .number({ invalid_type_error: 'El stock debe ser numérico' })
      .int('El stock debe ser entero')
      .min(0, 'El stock no puede ser negativo'),
  })
  .strict();

export const updateProductSchema = z
  .object({
    sku: skuSchema.optional(),
    name: z.string().trim().min(2).max(100).refine(noHtml, 'Sin etiquetas HTML').optional(),
    brand: z.string().trim().max(50).refine(noHtml, 'Sin etiquetas HTML').nullable().optional(),
    category: z.string().trim().max(50).refine(noHtml, 'Sin etiquetas HTML').nullable().optional(),
    department: z.string().trim().max(50).refine(noHtml, 'Sin etiquetas HTML').nullable().optional(),
    price: z
      .number({ invalid_type_error: 'El precio debe ser numérico' })
      .positive('El precio debe ser mayor a 0')
      .optional(),
    minStock: z.number().int().min(0, 'El stock mínimo no puede ser negativo').optional(),
    supplierId: z.number().int().positive().nullable().optional(),
    variants: z.array(updateVariantSchema).optional(),
  })
  .strict();

const baseProductFilterFields = {
  q: optionalFilterString(100),
  size: optionalFilterString(30),
  color: optionalFilterString(30),
  department: optionalFilterString(50),
  brand: optionalFilterString(50),
};

export const searchProductsQuerySchema = z.object(baseProductFilterFields).strict();

export const CATALOG_SORT_FIELDS = [
  'id',
  'sku',
  'name',
  'department',
  'brand',
  'category',
  'price',
  'minStock',
  'isActive',
  'supplier',
  'totalStock',
] as const;

export type CatalogSortField = (typeof CATALOG_SORT_FIELDS)[number];

const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((val) => val === true || val === 'true');

export const fullCatalogQuerySchema = z
  .object({
    ...baseProductFilterFields,
    includeInactive: queryBoolean.default(false),
    page: z.coerce.number().int().min(1, 'La página debe ser al menos 1').default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1, 'El límite debe ser al menos 1')
      .max(100, 'El límite máximo es 100')
      .default(20),
    sortBy: z.enum(CATALOG_SORT_FIELDS).default('id'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .strict();

export const deactivateProductSchema = z
  .object({
    reason: z.enum(
      [
        DEACTIVATION_REASONS.NO_SUPPLY,
        DEACTIVATION_REASONS.LOW_DEMAND,
        DEACTIVATION_REASONS.OTHER,
      ],
      {
        errorMap: () => ({ message: 'Selecciona un motivo de baja válido' }),
      }
    ),
  })
  .strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type DeactivateProductInput = z.infer<typeof deactivateProductSchema>;
export type SearchProductsQuery = z.infer<typeof searchProductsQuerySchema>;
export type CatalogQuery = z.infer<typeof fullCatalogQuerySchema>;