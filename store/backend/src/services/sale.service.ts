import { ROLES } from '../config/constants';
import { httpError } from '../config/httpError';
import {
  createSaleRecord,
  findSaleById,
  findSales,
  SaleWithRelations,
} from '../models/sale.model';
import { SessionUser } from '../types/express';
import { CreateSaleInput } from '../validators/sale.validator';

export async function registerSale(
  input: CreateSaleInput,
  userId: number
): Promise<SaleWithRelations> {
  return createSaleRecord(input, userId);
}

export async function listSales(user: SessionUser): Promise<SaleWithRelations[]> {
  if (user.role === ROLES.ADMIN) {
    return findSales();
  }
  return findSales({ userId: user.id });
}

export async function getSaleById(id: number, user: SessionUser): Promise<SaleWithRelations> {
  const sale = await findSaleById(id);
  if (!sale) {
    throw httpError(404, 'Venta o apartado no encontrado');
  }

  if (user.role !== ROLES.ADMIN && sale.userId !== user.id) {
    throw httpError(403, 'No tienes permiso para ver esta venta');
  }

  return sale;
}