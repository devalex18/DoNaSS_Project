import { client } from '../../conf/axios';
import type {
  CreateExchangePayload,
  ExchangeDto,
  LookupSaleForExchangeDto,
} from '../types/Exchange';

export async function lookupExchangeSales(q: string): Promise<LookupSaleForExchangeDto[]> {
  const response = await client.get<LookupSaleForExchangeDto[]>('/exchanges/lookup', {
    params: { q: q.trim() },
  });
  return response.data;
}

export async function listExchanges(): Promise<ExchangeDto[]> {
  const response = await client.get<ExchangeDto[]>('/exchanges');
  return response.data;
}

export async function createExchange(payload: CreateExchangePayload): Promise<ExchangeDto> {
  const response = await client.post<ExchangeDto>('/exchanges', payload);
  return response.data;
}
