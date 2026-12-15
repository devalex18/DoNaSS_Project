import { randomBytes } from 'node:crypto';
import { Customer, Payment, Product, Sale, SaleItem, User, Variant } from '@prisma/client';
import prisma from '../config/db';
import {
  DEFAULT_COMMISSION_AMOUNT,
  LAYAWAY_DAYS,
  SALE_STATUS,
  SALE_TYPES,
} from '../config/constants';
import { httpError } from '../config/httpError';
import { AddPaymentInput, CreateSaleInput, ShippingAddressInput } from '../validators/sale.validator';

export type SaleItemWithVariant = SaleItem & {
  variant: Variant & { product: Product };
};

export type SaleWithRelations = Sale & {
  customer: Pick<Customer, 'id' | 'name' | 'phone'>;
  user: Pick<User, 'id' | 'name'>;
  items: SaleItemWithVariant[];
  payments: Payment[];
};

export interface SaleSearchFilters {
  userId?: number;
  type?: string;
  status?: string;
  customerId?: number;
  isShipping?: boolean;
  from?: Date;
  to?: Date;
}

export interface CommissionRateEntry {
  id: number;
  tipo: 'monto_fijo' | 'porcentaje';
  valor: number;
  amount: number;
  vigenteDesde: Date;
  effectiveFrom: string;
}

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

function mapCommissionRow(row: {
  id: number;
  tipo: string;
  valor: { toString(): string } | number;
  vigenteDesde: Date;
}): CommissionRateEntry {
  const numericValue = roundMoney(Number(row.valor));
  const tipo = row.tipo === 'porcentaje' ? 'porcentaje' : 'monto_fijo';
  return {
    id: row.id,
    tipo,
    valor: numericValue,
    amount: numericValue,
    vigenteDesde: row.vigenteDesde,
    effectiveFrom: row.vigenteDesde.toISOString(),
  };
}

export async function getCurrentCommissionRate(): Promise<CommissionRateEntry> {
  const latest = await prisma.commissionConfig.findFirst({
    orderBy: [{ vigenteDesde: 'desc' }, { id: 'desc' }],
  });

  if (!latest) {
    const fallbackDate = new Date(0);
    return {
      id: 0,
      tipo: 'monto_fijo',
      valor: DEFAULT_COMMISSION_AMOUNT,
      amount: DEFAULT_COMMISSION_AMOUNT,
      vigenteDesde: fallbackDate,
      effectiveFrom: fallbackDate.toISOString(),
    };
  }

  return mapCommissionRow(latest);
}

export async function getCommissionHistory(): Promise<CommissionRateEntry[]> {
  const rows = await prisma.commissionConfig.findMany({
    orderBy: [{ vigenteDesde: 'desc' }, { id: 'desc' }],
  });

  if (rows.length === 0) {
    return [await getCurrentCommissionRate()];
  }

  return rows.map(mapCommissionRow);
}

export async function setCommissionRate(
  amount: number,
  tipo: 'monto_fijo' | 'porcentaje' = 'monto_fijo',
  vigenteDesde: Date = new Date()
): Promise<CommissionRateEntry> {
  const created = await prisma.commissionConfig.create({
    data: {
      tipo,
      valor: roundMoney(amount),
      vigenteDesde,
    },
  });

  return mapCommissionRow(created);
}

export async function getCommissionAmountForDate(
  date: Date,
  saleTotal?: number
): Promise<number> {
  const applicable = await prisma.commissionConfig.findFirst({
    where: {
      vigenteDesde: { lte: date },
    },
    orderBy: [{ vigenteDesde: 'desc' }, { id: 'desc' }],
  });

  const rateValue = applicable
    ? roundMoney(Number(applicable.valor))
    : DEFAULT_COMMISSION_AMOUNT;
  const rateType = applicable?.tipo ?? 'monto_fijo';

  if (rateType === 'porcentaje' && typeof saleTotal === 'number') {
    return roundMoney((saleTotal * rateValue) / 100);
  }

  return rateValue;
}

export function calculateDaysLeft(dueDate: Date | null): number | null {
  if (!dueDate) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dueUtc = Date.UTC(
    dueDate.getUTCFullYear(),
    dueDate.getUTCMonth(),
    dueDate.getUTCDate()
  );
  return Math.round((dueUtc - todayUtc) / (24 * 60 * 60 * 1000));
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

export async function findSales(filters: SaleSearchFilters = {}): Promise<SaleWithRelations[]> {
  const createdAtFilter =
    filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lte: filters.to } : {}),
          },
        }
      : {};

  return prisma.sale.findMany({
    where: {
      ...(filters.userId !== undefined ? { userId: filters.userId } : {}),
      ...(filters.type !== undefined ? { type: filters.type } : {}),
      ...(filters.status !== undefined ? { status: filters.status } : {}),
      ...(filters.customerId !== undefined ? { customerId: filters.customerId } : {}),
      ...(filters.isShipping !== undefined ? { isShipping: filters.isShipping } : {}),
      ...createdAtFilter,
    },
    include: SALE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

export async function findCommissionableSales(
  filters: { userId?: number; from?: Date; to?: Date } = {}
): Promise<SaleWithRelations[]> {
  const createdAtFilter =
    filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lte: filters.to } : {}),
          },
        }
      : {};

  const candidates = await prisma.sale.findMany({
    where: {
      ...(filters.userId !== undefined ? { userId: filters.userId } : {}),
      status: { in: [SALE_STATUS.PAID, SALE_STATUS.DELIVERED, SALE_STATUS.SHIPPED] },
      ...createdAtFilter,
    },
    include: SALE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });

  return candidates.filter((sale) => {
    if (
      sale.type === SALE_TYPES.LAYAWAY &&
      sale.status !== SALE_STATUS.DELIVERED &&
      sale.status !== SALE_STATUS.SHIPPED
    ) {
      return false;
    }
    const total = roundMoney(Number(sale.total));
    const paid = roundMoney(sale.payments.reduce((acc, p) => acc + Number(p.amount), 0));
    return paid >= total - 0.001;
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

    let resolvedAddress: ShippingAddressInput | null = null;

    if (input.isShipping) {
      if (input.shippingAddress) {
        resolvedAddress = input.shippingAddress;
      } else if (input.reusePreviousAddress) {
        if (
          !customer.shippingFullName ||
          !customer.shippingStreet ||
          !customer.shippingNumber ||
          !customer.shippingNeighborhood ||
          !customer.shippingCity ||
          !customer.shippingState ||
          !customer.shippingZipCode ||
          !customer.shippingPhone
        ) {
          throw httpError(422, 'El cliente no tiene una dirección de envío previa registrada');
        }

        resolvedAddress = {
          fullName: customer.shippingFullName,
          street: customer.shippingStreet,
          number: customer.shippingNumber,
          neighborhood: customer.shippingNeighborhood,
          city: customer.shippingCity,
          state: customer.shippingState,
          zipCode: customer.shippingZipCode,
          phone: customer.shippingPhone,
        };
      }

      if (resolvedAddress) {
        await tx.customer.update({
          where: { id: customer.id },
          data: {
            shippingFullName: resolvedAddress.fullName,
            shippingStreet: resolvedAddress.street,
            shippingNumber: resolvedAddress.number,
            shippingNeighborhood: resolvedAddress.neighborhood,
            shippingCity: resolvedAddress.city,
            shippingState: resolvedAddress.state,
            shippingZipCode: resolvedAddress.zipCode,
            shippingPhone: resolvedAddress.phone,
          },
        });
      }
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
        ...(resolvedAddress
          ? {
              shippingFullName: resolvedAddress.fullName,
              shippingStreet: resolvedAddress.street,
              shippingNumber: resolvedAddress.number,
              shippingNeighborhood: resolvedAddress.neighborhood,
              shippingCity: resolvedAddress.city,
              shippingState: resolvedAddress.state,
              shippingZipCode: resolvedAddress.zipCode,
              shippingPhone: resolvedAddress.phone,
            }
          : {}),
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

export async function addPaymentRecord(
  saleId: number,
  input: AddPaymentInput,
  userId: number
): Promise<SaleWithRelations> {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: SALE_INCLUDE,
    });
    if (!sale) {
      throw httpError(404, 'Venta o apartado no encontrado');
    }

    if (sale.status === SALE_STATUS.EXPIRED) {
      throw httpError(409, 'El apartado está vencido y ya no acepta abonos');
    }

    if (
      sale.status === SALE_STATUS.DELIVERED ||
      sale.status === SALE_STATUS.PAID ||
      sale.status === SALE_STATUS.SHIPPED
    ) {
      throw httpError(409, 'Esta operación ya está liquidada');
    }

    if (sale.type === SALE_TYPES.LAYAWAY && sale.dueDate) {
      const daysLeft = calculateDaysLeft(sale.dueDate);
      if (daysLeft !== null && daysLeft < 0) {
        throw httpError(409, 'El apartado está vencido y ya no acepta abonos');
      }
    }

    const paidAmount = roundMoney(sale.payments.reduce((sum, p) => sum + Number(p.amount), 0));
    const balance = roundMoney(Math.max(0, Number(sale.total) - paidAmount));

    if (balance <= 0) {
      throw httpError(409, 'Esta operación ya está liquidada');
    }

    const amount = roundMoney(input.amount);
    if (amount > balance + 0.001) {
      throw httpError(422, 'El abono no puede exceder el saldo pendiente');
    }

    await tx.payment.create({
      data: {
        saleId,
        userId,
        amount,
        method: input.method,
        reference: input.reference?.trim() || null,
      },
    });

    const newBalance = roundMoney(Math.max(0, balance - amount));
    if (newBalance <= 0.001) {
      await tx.sale.update({
        where: { id: saleId },
        data: { status: SALE_STATUS.PAID },
      });
    }

    const updated = await tx.sale.findUnique({
      where: { id: saleId },
      include: SALE_INCLUDE,
    });
    if (!updated) {
      throw httpError(404, 'Venta o apartado no encontrado');
    }

    return updated;
  });
}

export async function deliverLayawayRecord(
  saleId: number,
  userId: number
): Promise<SaleWithRelations> {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: SALE_INCLUDE,
    });
    if (!sale) {
      throw httpError(404, 'Apartado no encontrado');
    }

    if (sale.type !== SALE_TYPES.LAYAWAY) {
      throw httpError(409, 'Solo los apartados pueden marcarse como entregados');
    }

    if (sale.status === SALE_STATUS.DELIVERED) {
      throw httpError(409, 'El apartado ya fue entregado');
    }

    if (sale.status === SALE_STATUS.SHIPPED) {
      throw httpError(409, 'El apartado ya fue enviado por Estafeta');
    }

    if (sale.status !== SALE_STATUS.PAID) {
      throw httpError(409, 'El apartado debe estar liquidado antes de entregarse');
    }

    for (const item of sale.items) {
      await tx.variant.update({
        where: { id: item.variantId },
        data: {
          stock: { decrement: item.quantity },
          reservedStock: { decrement: item.quantity },
        },
      });

      await tx.stockMovement.create({
        data: {
          variantId: item.variantId,
          userId,
          previousValue: item.variant.stock,
          newValue: item.variant.stock - item.quantity,
          reason: 'venta',
        },
      });
    }

    return tx.sale.update({
      where: { id: saleId },
      data: { status: SALE_STATUS.DELIVERED },
      include: SALE_INCLUDE,
    });
  });
}

export async function registerSaleTrackingRecord(
  saleId: number,
  trackingNumber: string,
  userId: number
): Promise<SaleWithRelations> {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: SALE_INCLUDE,
    });

    if (!sale) {
      throw httpError(404, 'Venta o apartado no encontrado');
    }

    if (!sale.isShipping) {
      throw httpError(409, 'Esta operación no está marcada como envío');
    }

    if (sale.status === SALE_STATUS.EXPIRED) {
      throw httpError(409, 'No se puede registrar guía en un apartado vencido');
    }

    if (sale.status === SALE_STATUS.LAYAWAY) {
      throw httpError(409, 'El pedido debe estar liquidado antes de registrar el envío');
    }

    if (sale.type === SALE_TYPES.LAYAWAY && sale.status === SALE_STATUS.PAID) {
      for (const item of sale.items) {
        await tx.variant.update({
          where: { id: item.variantId },
          data: {
            stock: { decrement: item.quantity },
            reservedStock: { decrement: item.quantity },
          },
        });

        await tx.stockMovement.create({
          data: {
            variantId: item.variantId,
            userId,
            previousValue: item.variant.stock,
            newValue: item.variant.stock - item.quantity,
            reason: 'venta',
          },
        });
      }
    }

    return tx.sale.update({
      where: { id: saleId },
      data: {
        trackingNumber,
        status: SALE_STATUS.SHIPPED,
        shippedAt: sale.shippedAt ?? new Date(),
      },
      include: SALE_INCLUDE,
    });
  });
}