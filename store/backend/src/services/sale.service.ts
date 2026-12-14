import { ROLES, SALE_TYPES } from '../config/constants';
import { httpError } from '../config/httpError';
import {
  addPaymentRecord,
  createSaleRecord,
  deliverLayawayRecord,
  findSaleById,
  findSales,
  registerSaleTrackingRecord,
  SaleWithRelations,
} from '../models/sale.model';
import { SessionUser } from '../types/express';
import { AddPaymentInput, CreateSaleInput, ListSalesQuery } from '../validators/sale.validator';

export async function registerSale(
  input: CreateSaleInput,
  userId: number
): Promise<SaleWithRelations> {
  return createSaleRecord(input, userId);
}

export async function listSales(
  user: SessionUser,
  filters: ListSalesQuery = {}
): Promise<SaleWithRelations[]> {
  if (user.role === ROLES.ADMIN || filters.type === SALE_TYPES.LAYAWAY) {
    return findSales(filters);
  }
  return findSales({ ...filters, userId: user.id });
}

export async function getSaleById(id: number, user: SessionUser): Promise<SaleWithRelations> {
  const sale = await findSaleById(id);
  if (!sale) {
    throw httpError(404, 'Venta o apartado no encontrado');
  }

  if (user.role !== ROLES.ADMIN && sale.type !== SALE_TYPES.LAYAWAY && sale.userId !== user.id) {
    throw httpError(403, 'No tienes permiso para ver esta venta');
  }

  return sale;
}

export async function addSalePayment(
  saleId: number,
  input: AddPaymentInput,
  userId: number
): Promise<SaleWithRelations> {
  return addPaymentRecord(saleId, input, userId);
}

export async function deliverLayaway(
  saleId: number,
  userId: number
): Promise<SaleWithRelations> {
  return deliverLayawayRecord(saleId, userId);
}

export async function registerSaleTracking(
  saleId: number,
  trackingNumber: string,
  userId: number
): Promise<SaleWithRelations> {
  return registerSaleTrackingRecord(saleId, trackingNumber, userId);
}