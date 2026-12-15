import { client } from '../../conf/axios';
import type { SalesReportQuery, SalesReportResponse } from '../types/Report';

export async function getSalesReport(
  query: SalesReportQuery = {}
): Promise<SalesReportResponse> {
  const params: Record<string, string | number> = {};
  if (query.employeeId) params.employeeId = query.employeeId;
  if (query.customerId) params.customerId = query.customerId;
  if (query.type) params.type = query.type;
  if (query.status) params.status = query.status;
  if (query.from) params.from = query.from;
  if (query.to) params.to = query.to;

  const response = await client.get<SalesReportResponse>('/reports/sales', { params });
  return response.data;
}
