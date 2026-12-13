import { ROLES, SALE_TYPES } from '../config/constants';
import { httpError } from '../config/httpError';
import {
  addPaymentRecord,
  CommissionRateEntry,
  createSaleRecord,
  deliverLayawayRecord,
  findCommissionableSales,
  findSaleById,
  findSales,
  getCommissionAmountForDate,
  getCommissionHistory,
  getCurrentCommissionRate,
  SaleWithRelations,
  setCommissionRate,
} from '../models/sale.model';
import { SessionUser } from '../types/express';
import {
  AddPaymentInput,
  CommissionReportQuery,
  CreateSaleInput,
  ListSalesQuery,
  UpdateCommissionInput,
} from '../validators/sale.validator';

export interface CommissionSettingsResponse {
  current: CommissionRateEntry;
  history: CommissionRateEntry[];
}

export interface CommissionReportResponse {
  filters: {
    employeeId: number | null;
    from: string | null;
    to: string | null;
  };
  currentCommissionPerSale: number;
  salesCount: number;
  totalSold: number;
  commissionEarned: number;
}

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
  const mappedFilters = {
    type: filters.type,
    status: filters.status,
    customerId: filters.customerId,
    from: filters.from ? new Date(filters.from) : undefined,
    to: filters.to ? new Date(filters.to) : undefined,
  };

  if (user.role === ROLES.ADMIN || filters.type === SALE_TYPES.LAYAWAY) {
    return findSales({
      ...mappedFilters,
      ...(filters.employeeId !== undefined ? { userId: filters.employeeId } : {}),
    });
  }
  return findSales({ ...mappedFilters, userId: user.id });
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

export async function getCommissionSettings(user: SessionUser): Promise<CommissionSettingsResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede consultar la configuración de comisiones');
  }
  return {
    current: getCurrentCommissionRate(),
    history: getCommissionHistory(),
  };
}

export async function updateCommissionSettings(
  user: SessionUser,
  input: UpdateCommissionInput
): Promise<CommissionSettingsResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede modificar la comisión');
  }
  const updated = setCommissionRate(input.amount, user.id);
  return {
    current: updated,
    history: getCommissionHistory(),
  };
}

export async function getCommissionReport(
  user: SessionUser,
  query: CommissionReportQuery = {}
): Promise<CommissionReportResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede consultar el reporte de comisiones');
  }

  const sales = await findCommissionableSales({
    userId: query.employeeId,
    from: query.from ? new Date(query.from) : undefined,
    to: query.to ? new Date(query.to) : undefined,
  });

  let totalSold = 0;
  let commissionEarned = 0;

  for (const sale of sales) {
    totalSold = Math.round((totalSold + Number(sale.total)) * 100) / 100;
    commissionEarned =
      Math.round((commissionEarned + getCommissionAmountForDate(new Date(sale.createdAt))) * 100) /
      100;
  }

  return {
    filters: {
      employeeId: query.employeeId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
    },
    currentCommissionPerSale: getCurrentCommissionRate().amount,
    salesCount: sales.length,
    totalSold,
    commissionEarned,
  };
}