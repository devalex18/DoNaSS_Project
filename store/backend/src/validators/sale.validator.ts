import { z } from 'zod';
import { PAYMENT_METHODS, SALE_STATUS, SALE_TYPES } from '../config/constants';

const noHtml = (val: string): boolean => !/<[^>]*>/g.test(val);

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
  });

export const addPaymentSchema = paymentSchema.superRefine((data, ctx) => {
  if (data.method === PAYMENT_METHODS.TRANSFER && !data.reference?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['reference'],
      message: 'El número de referencia es obligatorio en transferencias',
    });
  }
});

export const listSalesQuerySchema = z
  .object({
    type: z.enum([SALE_TYPES.SALE, SALE_TYPES.LAYAWAY]).optional(),
    status: z
      .enum([
        SALE_STATUS.PAID,
        SALE_STATUS.LAYAWAY,
        SALE_STATUS.DELIVERED,
        SALE_STATUS.EXPIRED,
      ])
      .optional(),
    customerId: z.coerce.number().int().positive('ID de cliente inválido').optional(),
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

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type AddPaymentInput = z.infer<typeof addPaymentSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;
export type UpdateCommissionInput = z.infer<typeof updateCommissionSchema>;
export type CommissionReportQuery = z.infer<typeof commissionReportQuerySchema>;
