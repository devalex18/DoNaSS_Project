import { randomBytes } from 'node:crypto';
import { Customer, Payment, Product, Sale, SaleItem, User, Variant } from '@prisma/client';
import prisma from '../config/db';
import { LAYAWAY_DAYS, SALE_STATUS, SALE_TYPES } from '../config/constants';
import { httpError } from '../config/httpError';
import { CreateSaleInput } from '../validators/sale.validator';

export type SaleItemWithVariant = SaleItem & {
  variant: Variant & { product: Product };
};

export type SaleWithRelations = Sale & {
  customer: Pick<Customer, 'id' | 'name' | 'phone'>;
  user: Pick<User, 'id' | 'name'>;
  items: SaleItemWithVariant[];
  payments: Payment[];
};

const SALE_INCLUDE = {
  customer: { select: { id: true, name: true, phone: true } },
  user: { select: { id: true, name: true } },
  items: {
    include: {
      variant: {
        include: { product: true },
      },
    },
    orderBy: { id: 'asc' as const },
  },
  payments: {
    orderBy: { paidAt: 'asc' as const },
  },
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function generateFolio(type: string): string {
  const prefix = type === SALE_TYPES.LAYAWAY ? 'A' : 'V';
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${y}${m}${d}-${suffix}`;
}

export async function findSaleById(id: number): Promise<SaleWithRelations | null> {
  return prisma.sale.findUnique({
    where: { id },
    include: SALE_INCLUDE,
  });
}

export async function findSales(filters: { userId?: number } = {}): Promise<SaleWithRelations[]> {
  return prisma.sale.findMany({
    where: filters.userId !== undefined ? { userId: filters.userId } : {},
    include: SALE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

export async function createSaleRecord(
  input: CreateSaleInput,
  userId: number
): Promise<SaleWithRelations> {
  const quantityByVariant = new Map<number, number>();
  for (const item of input.items) {
    quantityByVariant.set(
      item.variantId,
      (quantityByVariant.get(item.variantId) ?? 0) + item.quantity
    );
  }
  const variantIds = Array.from(quantityByVariant.keys());

  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { id: input.customerId },
    });
    if (!customer) {
      throw httpError(404, 'Cliente no encontrado');
    }

    const variants = await tx.variant.findMany({
      where: { id: { in: variantIds } },
      include: { product: true },
    });

    const variantMap = new Map(variants.map((v) => [v.id, v]));
    const preparedItems: Array<{
      variant: Variant & { product: Product };
      quantity: number;
      unitPrice: number;
      subtotal: number;
    }> = [];

    let total = 0;

    for (const [variantId, quantity] of quantityByVariant.entries()) {
      const variant = variantMap.get(variantId);
      if (!variant) {
        throw httpError(404, 'Prenda o variante no encontrada');
      }
      if (!variant.product.isActive) {
        throw httpError(409, 'No se puede vender un producto inactivo');
      }

      const availableStock = variant.stock - variant.reservedStock;
      if (availableStock <= 0 || availableStock < quantity) {
        throw httpError(
          409,
          `Producto agotado o sin stock suficiente: ${variant.product.name} (${variant.size} - ${variant.color})`
        );
      }

      const unitPrice = Number(variant.product.price);
      const subtotal = roundMoney(unitPrice * quantity);
      total = roundMoney(total + subtotal);

      preparedItems.push({ variant, quantity, unitPrice, subtotal });
    }

    const paymentAmount = roundMoney(input.payment.amount);
    if (paymentAmount > total + 0.001) {
      throw httpError(422, 'El pago no puede exceder el total de la operación');
    }
    if (input.type === SALE_TYPES.SALE && paymentAmount < total - 0.001) {
      throw httpError(422, 'En venta de contado el pago debe cubrir el total');
    }

    const isLayaway = input.type === SALE_TYPES.LAYAWAY;
    const dueDate = isLayaway
      ? new Date(Date.now() + LAYAWAY_DAYS * 24 * 60 * 60 * 1000)
      : null;

    const status = isLayaway
      ? paymentAmount >= total - 0.001
        ? SALE_STATUS.PAID
        : SALE_STATUS.LAYAWAY
      : SALE_STATUS.PAID;

    for (const item of preparedItems) {
      if (isLayaway) {
        await tx.variant.update({
          where: { id: item.variant.id },
          data: { reservedStock: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            variantId: item.variant.id,
            userId,
            previousValue: item.variant.stock - item.variant.reservedStock,
            newValue: item.variant.stock - (item.variant.reservedStock + item.quantity),
            reason: 'apartado',
          },
        });
      } else {
        await tx.variant.update({
          where: { id: item.variant.id },
          data: { stock: { decrement: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            variantId: item.variant.id,
            userId,
            previousValue: item.variant.stock,
            newValue: item.variant.stock - item.quantity,
            reason: 'venta',
          },
        });
      }
    }

    return tx.sale.create({
      data: {
        customerId: customer.id,
        userId,
        folio: generateFolio(input.type),
        type: input.type,
        status,
        isShipping: input.isShipping,
        total,
        dueDate,
        items: {
          create: preparedItems.map((item) => ({
            variantId: item.variant.id,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
          })),
        },
        payments: {
          create: [
            {
              userId,
              amount: paymentAmount,
              method: input.payment.method,
              reference: input.payment.reference?.trim() || null,
            },
          ],
        },
      },
      include: SALE_INCLUDE,
    });
  });
}