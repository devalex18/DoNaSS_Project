import { randomBytes } from 'node:crypto';
import { Customer, Exchange, Payment, Product, Sale, SaleItem, User, Variant } from '@prisma/client';
import prisma from '../config/db';
import {
  EXCHANGE_REASONS,
  EXCHANGE_WINDOW_DAYS,
  ROLES,
  SALE_STATUS,
} from '../config/constants';
import { httpError } from '../config/httpError';
import { SessionUser } from '../types/express';
import { CreateExchangeInput } from '../validators/exchange.validator';

export type ExchangeWithRelations = Exchange & {
  sale: Sale & {
    customer: Pick<Customer, 'id' | 'name' | 'phone'>;
  };
  returnedVariant: Variant & { product: Product };
  newVariant: Variant & { product: Product };
  user: Pick<User, 'id' | 'name'>;
  authorizedBy: Pick<User, 'id' | 'name'> | null;
  payments: Payment[];
};

export type EligibleSaleForExchange = Sale & {
  customer: Pick<Customer, 'id' | 'name' | 'phone'>;
  items: Array<SaleItem & { variant: Variant & { product: Product } }>;
  exchanges: Exchange[];
};

const EXCHANGE_INCLUDE = {
  sale: {
    include: {
      customer: { select: { id: true, name: true, phone: true } },
    },
  },
  returnedVariant: {
    include: { product: true },
  },
  newVariant: {
    include: { product: true },
  },
  user: { select: { id: true, name: true } },
  authorizedBy: { select: { id: true, name: true } },
  payments: { orderBy: { paidAt: 'asc' as const } },
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function generateExchangeFolio(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = randomBytes(2).toString('hex').toUpperCase();
  return `C-${y}${m}${d}-${suffix}`;
}

export function calculateDaysSince(date: Date): number {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const saleUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.max(0, Math.floor((todayUtc - saleUtc) / (24 * 60 * 60 * 1000)));
}

export async function lookupEligibleSales(q: string): Promise<EligibleSaleForExchange[]> {
  return prisma.sale.findMany({
    where: {
      status: { in: [SALE_STATUS.PAID, SALE_STATUS.DELIVERED, SALE_STATUS.SHIPPED] },
      OR: [
        { folio: { contains: q, mode: 'insensitive' } },
        { customer: { name: { contains: q, mode: 'insensitive' } } },
        { customer: { phone: { contains: q } } },
      ],
    },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      items: {
        include: {
          variant: {
            include: { product: true },
          },
        },
        orderBy: { id: 'asc' },
      },
      exchanges: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
}

export async function findExchanges(): Promise<ExchangeWithRelations[]> {
  return prisma.exchange.findMany({
    include: EXCHANGE_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function findExchangeById(id: number): Promise<ExchangeWithRelations | null> {
  return prisma.exchange.findUnique({
    where: { id },
    include: EXCHANGE_INCLUDE,
  });
}

export async function createExchangeRecord(
  input: CreateExchangeInput,
  user: SessionUser
): Promise<ExchangeWithRelations> {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: input.saleId },
      include: {
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
        exchanges: true,
      },
    });
    if (!sale) {
      throw httpError(404, 'Venta original no encontrada');
    }
    if (
      sale.status !== SALE_STATUS.PAID && sale.status !== SALE_STATUS.DELIVERED && sale.status !== SALE_STATUS.SHIPPED
    ){
      throw httpError(
        409,
        'Solo se pueden realizar cambios sobre ventas liquidadas o apartados entregados'
      );
    }

    const soldQty = sale.items
      .filter((item) => item.variantId === input.returnedVariantId)
      .reduce((sum, item) => sum + item.quantity, 0);

    if (soldQty === 0) {
      throw httpError(422, 'La prenda a devolver no pertenece a este ticket de compra');
    }

    const alreadyExchanged = sale.exchanges.filter(
      (ex) => ex.returnedVariantId === input.returnedVariantId
    ).length;

    if (alreadyExchanged >= soldQty) {
      throw httpError(409, 'Todas las unidades de esta prenda en el ticket ya fueron cambiadas');
    }

    const returnedItem = sale.items.find((item) => item.variantId === input.returnedVariantId)!;
    const returnedPrice = roundMoney(Number(returnedItem.unitPrice));

    const maxDays =
      input.reason === EXCHANGE_REASONS.DEFECT
        ? EXCHANGE_WINDOW_DAYS.DEFECT
        : EXCHANGE_WINDOW_DAYS.NORMAL;
    const daysSinceSale = calculateDaysSince(sale.createdAt);
    const isOutOfWindow = daysSinceSale > maxDays;

    if (isOutOfWindow && user.role !== ROLES.ADMIN) {
      throw httpError(
        403,
        `El plazo de cambio (${maxDays} días) ha vencido. Solo un administrador puede autorizar este cambio`
      );
    }

    const authorizedById = isOutOfWindow ? user.id : null;

    const newVariant = await tx.variant.findUnique({
      where: { id: input.newVariantId },
      include: { product: true },
    });

    if (!newVariant) {
      throw httpError(404, 'La prenda nueva no fue encontrada');
    }

    if (!newVariant.product.isActive) {
      throw httpError(409, 'No se puede cambiar por un producto inactivo');
    }

    const availableStock = newVariant.stock - newVariant.reservedStock;
    if (availableStock < 1) {
      throw httpError(409, 'La prenda nueva está agotada o sin stock disponible');
    }

    const newPrice = roundMoney(Number(newVariant.product.price));
    if (newPrice < returnedPrice - 0.001) {
      throw httpError(
        422,
        'No se permiten cambios por una prenda de menor precio (sin reembolsos ni crédito en tienda)'
      );
    }

    const difference = roundMoney(Math.max(0, newPrice - returnedPrice));
    if (difference > 0 && !input.payment) {
      throw httpError(422, 'Debes registrar el método de pago para cubrir la diferencia de precio');
    }

    if (input.reason === EXCHANGE_REASONS.NORMAL) {
      await tx.variant.update({
        where: { id: input.returnedVariantId },
        data: { stock: { increment: 1 } },
      });

      await tx.stockMovement.create({
        data: {
          variantId: input.returnedVariantId,
          userId: user.id,
          previousValue: returnedItem.variant.stock,
          newValue: returnedItem.variant.stock + 1,
          reason: 'cambio',
        },
      });
    } else {
      await tx.variant.update({
        where: { id: input.returnedVariantId },
        data: { defectiveStock: { increment: 1 } },
      });
    }

    await tx.variant.update({
      where: { id: input.newVariantId },
      data: { stock: { decrement: 1 } },
    });

    await tx.stockMovement.create({
      data: {
        variantId: input.newVariantId,
        userId: user.id,
        previousValue: newVariant.stock,
        newValue: newVariant.stock - 1,
        reason: 'cambio',
      },
    });

    return tx.exchange.create({
      data: {
        folio: generateExchangeFolio(),
        saleId: sale.id,
        returnedVariantId: input.returnedVariantId,
        newVariantId: input.newVariantId,
        userId: user.id,
        authorizedById,
        reason: input.reason,
        defectDescription:
          input.reason === EXCHANGE_REASONS.DEFECT
            ? input.defectDescription?.trim() || null
            : null,
        difference,
        ...(difference > 0 && input.payment
          ? {
              payments: {
                create: [
                  {
                    saleId: sale.id,
                    userId: user.id,
                    amount: difference,
                    method: input.payment.method,
                    reference: input.payment.reference?.trim() || null,
                  },
                ],
              },
            }
          : {}),
      },
      include: EXCHANGE_INCLUDE,
    });
  });
}
