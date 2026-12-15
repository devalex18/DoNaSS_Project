import { ROLES } from '../config/constants';
import { httpError } from '../config/httpError';
import { findSalesForReport } from '../models/report.model';
import {
  SalesReportFiltersInput,
  SalesReportPayload,
  serializeSalesReport,
} from '../serializers/report.serializer';
import { SessionUser } from '../types/express';

export type SalesReportQuery = SalesReportFiltersInput;
export type SalesReportResponse = SalesReportPayload;

function parseBoundaryDate(value: string, bound: 'start' | 'end'): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T${bound === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`);
  }
  return new Date(value);
}

export async function getSalesReport(
  user: SessionUser,
  query: SalesReportQuery = {}
): Promise<SalesReportResponse> {
  if (user.role !== ROLES.ADMIN) {
    throw httpError(403, 'Solo el administrador puede consultar el reporte de ventas');
  }

  const sales = await findSalesForReport({
    userId: query.employeeId,
    customerId: query.customerId,
    type: query.type,
    status: query.status,
    from: query.from ? parseBoundaryDate(query.from, 'start') : undefined,
    to: query.to ? parseBoundaryDate(query.to, 'end') : undefined,
  });

  return serializeSalesReport(sales, query);
}