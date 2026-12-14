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
    from: query.from ? new Date(query.from) : undefined,
    to: query.to ? new Date(query.to) : undefined,
  });

  return serializeSalesReport(sales, query);
}