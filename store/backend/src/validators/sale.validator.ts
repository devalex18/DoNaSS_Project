import { z } from 'zod';
import { ESTAFETA_TRACKING_REGEX, PAYMENT_METHODS, SALE_STATUS, SALE_TYPES } from '../config/constants';

const noHtml = (val: string): boolean => !/<[^>]*>/g.test(val);

const requiredAddressText = (label: string, max: number) =>
  z
    .string({ required_error: `${label} es obligatorio` })
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `Máximo ${max} caracteres`)
    .refine(noHtml, 'Sin etiquetas HTML');

export const shippingAddressSchema = z
  .object({
    fullName: requiredAddressText('El nombre completo', 100),
    street: requiredAddressText('La calle', 120),
    number: requiredAddressText('El número exterior/interior', 30),
    neighborhood: requiredAddressText('La colonia', 100),
    city: requiredAddressText('La ciudad', 80),
    state: requiredAddressText('El estado', 80),
    zipCode: z
      .string({ required_error: 'El código postal es obligatorio' })
      .trim()
      .regex(/^\d{5}$/, 'El código postal debe tener 5 dígitos'),
    phone: z
      .string({ required_error: 'El teléfono de envío es obligatorio' })
      .trim()
      .regex(/^\d{10}$/, 'El teléfono de envío debe tener 10 dígitos'),
  })
  .strict();

const saleItemSchema = z
  .object({
    variantId: z
      .number({
        required_error: 'La variante es obligatoria',
        invalid_type_error: 'La variante debe ser numérica',
      })
      .int('ID de variante inválido')
      .positive('ID de variante inválido'),
    quantity: z
      .number({
        required_error: 'La cantidad es obligatoria',
        invalid_type_error: 'La cantidad debe ser numérica',
      })
      .int('La cantidad debe ser entera')
      .min(1, 'La cantidad debe ser al menos 1'),
  })
  .strict();

const paymentSchema = z
  .object({
    method: z.enum([PAYMENT_METHODS.CASH, PAYMENT_METHODS.TRANSFER], {
      errorMap: () => ({ message: 'El método de pago debe ser efectivo o transferencia' }),
    }),
    amount: z
      .number({
        required_error: 'El monto del pago es obligatorio',
        invalid_type_error: 'El monto debe ser numérico',
      })
      .positive('El monto debe ser mayor a 0'),
    reference: z
      .string()
      .trim()
      .max(100, 'Máximo 100 caracteres')
      .refine(noHtml, 'Sin etiquetas HTML')
      .nullable()
      .optional(),
  })
  .strict();

export const createSaleSchema = z
  .object({
    customerId: z
      .number({
        required_error: 'El cliente es obligatorio',
        invalid_type_error: 'El cliente debe ser numérico',
      })
      .int('ID de cliente inválido')
      .positive('ID de cliente inválido'),
    type: z.enum([SALE_TYPES.SALE, SALE_TYPES.LAYAWAY]).default(SALE_TYPES.SALE),
    isShipping: z.boolean().default(false),
    reusePreviousAddress: z.boolean().default(false),
    shippingAddress: shippingAddressSchema.nullable().optional(),
    items: z
      .array(saleItemSchema, { required_error: 'Debes agregar al menos una prenda' })
      .min(1, 'Debes agregar al menos una prenda'),
    payment: paymentSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.payment.method === PAYMENT_METHODS.TRANSFER && !data.payment.reference?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['payment', 'reference'],
        message: 'El número de referencia es obligatorio en transferencias',
      });
    }
    if (data.isShipping && !data.reusePreviousAddress && !data.shippingAddress) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shippingAddress'],
        message: 'La dirección de envío es obligatoria cuando la venta es con envío',
      });
    }
    if (!data.isShipping && (data.shippingAddress || data.reusePreviousAddress)) {
      data.shippingAddress = null;
      data.reusePreviousAddress = false;
    }
  });
  export const registerTrackingSchema = z
  .object({
    trackingNumber: z
      .string({ required_error: 'El número de guía es obligatorio' })
      .trim()
      .regex(
        ESTAFETA_TRACKING_REGEX,
        'Formato de guía Estafeta inválido: debe contener 10 o 22 dígitos numéricos'
      ),
  })
  .strict();

export const addPaymentSchema = paymentSchema.superRefine((data, ctx) => {
  if (data.method === PAYMENT_METHODS.TRANSFER && !data.reference?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['reference'],
      message: 'El número de referencia es obligatorio en transferencias',
    });
  }
});

const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((val) => val === true || val === 'true');

export const listSalesQuerySchema = z
  .object({
    type: z.enum([SALE_TYPES.SALE, SALE_TYPES.LAYAWAY]).optional(),
    status: z
      .enum([
        SALE_STATUS.PAID,
        SALE_STATUS.LAYAWAY,
        SALE_STATUS.DELIVERED,
        SALE_STATUS.EXPIRED,
        SALE_STATUS.SHIPPED,
      ])
      .optional(),
    customerId: z.coerce.number().int().positive('ID de cliente inválido').optional(),
    isShipping: queryBoolean.optional(),
    employeeId: z.coerce.number().int().positive('ID de empleado inválido').optional(),
    from: z.string().datetime({ message: 'Fecha inicial (from) inválida' }).optional(),
    to: z.string().datetime({ message: 'Fecha final (to) inválida' }).optional(),
  })
  .strict();

export const updateCommissionSchema = z
  .object({
    amount: z
      .number({
        required_error: 'El monto de comisión es obligatorio',
        invalid_type_error: 'El monto debe ser numérico',
      })
      .min(0, 'La comisión no puede ser negativa')
      .max(1000000, 'Monto fuera de rango'),
  })
  .strict();

export const commissionReportQuerySchema = z
  .object({
    employeeId: z.coerce.number().int().positive('ID de empleado inválido').optional(),
    from: z.string().datetime({ message: 'Fecha inicial (from) inválida' }).optional(),
    to: z.string().datetime({ message: 'Fecha final (to) inválida' }).optional(),
  })
  .strict();

export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type RegisterTrackingInput = z.infer<typeof registerTrackingSchema>;
export type AddPaymentInput = z.infer<typeof addPaymentSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;
export type UpdateCommissionInput = z.infer<typeof updateCommissionSchema>;
export type CommissionReportQuery = z.infer<typeof commissionReportQuerySchema>;