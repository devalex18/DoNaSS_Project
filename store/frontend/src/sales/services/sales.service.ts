import { client } from '../../conf/axios';
import type {
  AddPaymentPayload,
  CreateSalePayload,
  SaleDto,
  SaleListFilters,
} from '../types/Sale';

export async function createSale(payload: CreateSalePayload): Promise<SaleDto> {
  const response = await client.post<SaleDto>('/sales', payload);
  return response.data;
}

export async function listSales(filters: SaleListFilters = {}): Promise<SaleDto[]> {
  const params: Record<string, string | number> = {};
  if (filters.type) params.type = filters.type;
  if (filters.status) params.status = filters.status;
  if (filters.customerId !== undefined) params.customerId = filters.customerId;

  const response = await client.get<SaleDto[]>('/sales', { params });
  return response.data;
}

export async function getSaleById(id: number): Promise<SaleDto> {
  const response = await client.get<SaleDto>(`/sales/${id}`);
  return response.data;
}

export async function addSalePayment(
  saleId: number,
  payload: AddPaymentPayload
): Promise<SaleDto> {
  const response = await client.post<SaleDto>(`/sales/${saleId}/payments`, payload);
  return response.data;
}

export async function deliverLayaway(saleId: number): Promise<SaleDto> {
  const response = await client.patch<SaleDto>(`/sales/${saleId}/deliver`);
  return response.data;
}
