import { z } from 'zod';
import { EXCHANGE_REASONS, PAYMENT_METHODS } from '../config/constants';

const noHtml = (val: string): boolean => !/<[^>]*>/g.test(val);

export const lookupExchangeSalesQuerySchema = z
  .object({
    q: z
      .string({ required_error: 'Ingresa un folio, nombre o teléfono' })
      .trim()
      .min(1, 'Ingresa un folio, nombre o teléfono')
      .max(100, 'Máximo 100 caracteres')
      .refine(noHtml, 'Sin etiquetas HTML'),
  })
  .strict();

const exchangePaymentSchema = z
  .object({
    method: z.enum([PAYMENT_METHODS.CASH, PAYMENT_METHODS.TRANSFER], {
      errorMap: () => ({ message: 'El método de pago debe ser efectivo o transferencia' }),
    }),
    reference: z
      .string()
      .trim()
      .max(100, 'Máximo 100 caracteres')
      .refine(noHtml, 'Sin etiquetas HTML')
      .nullable()
      .optional(),
  })
  .strict();

export const createExchangeSchema = z
  .object({
    saleId: z
      .number({
        required_error: 'La venta original es obligatoria',
        invalid_type_error: 'ID de venta inválido',
      })
      .int('ID de venta inválido')
      .positive('ID de venta inválido'),
    returnedVariantId: z
      .number({
        required_error: 'La prenda a devolver es obligatoria',
        invalid_type_error: 'ID de variante devuelta inválido',
      })
      .int('ID de variante devuelta inválido')
      .positive('ID de variante devuelta inválido'),
    newVariantId: z
      .number({
        required_error: 'La prenda nueva es obligatoria',
        invalid_type_error: 'ID de variante nueva inválido',
      })
      .int('ID de variante nueva inválido')
      .positive('ID de variante nueva inválido'),
    reason: z.enum([EXCHANGE_REASONS.NORMAL, EXCHANGE_REASONS.DEFECT], {
      errorMap: () => ({ message: 'Selecciona un motivo de cambio válido' }),
    }),
    conditionConfirmed: z.boolean().default(false),
    defectDescription: z
      .string()
      .trim()
      .max(255, 'Máximo 255 caracteres')
      .refine(noHtml, 'Sin etiquetas HTML')
      .nullable()
      .optional(),
    payment: exchangePaymentSchema.nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.reason === EXCHANGE_REASONS.NORMAL && !data.conditionConfirmed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['conditionConfirmed'],
        message: 'Debes confirmar que la prenda está en buen estado y con etiquetas',
      });
    }

    if (data.reason === EXCHANGE_REASONS.DEFECT && !data.defectDescription?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['defectDescription'],
        message: 'Debes describir el defecto de fábrica',
      });
    }

    if (
      data.payment?.method === PAYMENT_METHODS.TRANSFER &&
      !data.payment.reference?.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['payment', 'reference'],
        message: 'El número de referencia es obligatorio en transferencias',
      });
    }
  });

export type LookupExchangeSalesQuery = z.infer<typeof lookupExchangeSalesQuerySchema>;
export type CreateExchangeInput = z.infer<typeof createExchangeSchema>;
