import { DEFAULT_COMMISSION_AMOUNT, ROLES, SALE_TYPES } from '../config/constants';
import { httpError } from '../config/httpError';
import {
  addPaymentRecord,
  CommissionRateEntry,
  createSaleRecord,
  deliverLayawayRecord,
  findCommissionableSales,
  findSaleById,
  findSales,
  getCommissionHistory,
  getCurrentCommissionRate,
  registerSaleTrackingRecord,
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
    isShipping: filters.isShipping,
    from: filters.from ? new Date(filters.from) : undefined,
    to: filters.to ? new Date(filters.to) : undefined,
  };

  if (user.role === ROLES.ADMIN) {
    return findSales({
      ...mappedFilters,
      ...(filters.employeeId !== undefined ? { userId: filters.employeeId } : {}),
    });
  }

  if (filters.type === SALE_TYPES.LAYAWAY) {
    return findSales({
      ...mappedFilters,
      type: SALE_TYPES.LAYAWAY,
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

export async function registerSaleTracking(
  saleId: number,
  trackingNumber: string,
  userId: number
): Promise<SaleWithRelations> {
  return registerSaleTrackingRecord(saleId, trackingNumber, userId);
}

export async function getCommissionSettings(user: SessionUser): Promise<CommissionSettingsResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede consultar la configuración de comisiones');
  }
  const [current, history] = await Promise.all([
    getCurrentCommissionRate(),
    getCommissionHistory(),
  ]);
  return {
    current,
    history,
  };
}

export async function updateCommissionSettings(
  user: SessionUser,
  input: UpdateCommissionInput
): Promise<CommissionSettingsResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede modificar la comisión');
  }
  const updated = await setCommissionRate(input.amount);
  const history = await getCommissionHistory();
  return {
    current: updated,
    history,
  };
}

export async function getCommissionReport(
  user: SessionUser,
  query: CommissionReportQuery = {}
): Promise<CommissionReportResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede consultar el reporte de comisiones');
  }

  const [sales, history, currentRate] = await Promise.all([
    findCommissionableSales({
      userId: query.employeeId,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    }),
    getCommissionHistory(),
    getCurrentCommissionRate(),
  ]);

  let totalSold = 0;
  let commissionEarned = 0;

  for (const sale of sales) {
    const saleTotal = Number(sale.total);
    const saleTime = new Date(sale.createdAt).getTime();
    const applicable = history.find((entry) => entry.vigenteDesde.getTime() <= saleTime);
    const rateValue = applicable ? applicable.amount : DEFAULT_COMMISSION_AMOUNT;
    const saleCommission =
      applicable?.tipo === 'porcentaje'
        ? Math.round(((saleTotal * rateValue) / 100) * 100) / 100
        : rateValue;

    totalSold = Math.round((totalSold + saleTotal) * 100) / 100;
    commissionEarned = Math.round((commissionEarned + saleCommission) * 100) / 100;
  }

  return {
    filters: {
      employeeId: query.employeeId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
    },
    currentCommissionPerSale: currentRate.amount,
    salesCount: sales.length,
    totalSold,
    commissionEarned,
  };
}