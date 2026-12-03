import { client } from '../../conf/axios';
import type { CreateSalePayload, SaleDto } from '../types/Sale';

export async function createSale(payload: CreateSalePayload): Promise<SaleDto> {
  const response = await client.post<SaleDto>('/sales', payload);
  return response.data;
}

export async function listSales(): Promise<SaleDto[]> {
  const response = await client.get<SaleDto[]>('/sales');
  return response.data;
}

export async function getSaleById(id: number): Promise<SaleDto> {
  const response = await client.get<SaleDto>(`/sales/${id}`);
  return response.data;
}
