import { httpError } from '../config/httpError';
import {
  createExchangeRecord,
  EligibleSaleForExchange,
  ExchangeWithRelations,
  findExchangeById,
  findExchanges,
  lookupEligibleSales,
} from '../models/exchange.model';
import { SessionUser } from '../types/express';
import { CreateExchangeInput } from '../validators/exchange.validator';

export async function lookupSalesForExchange(q: string): Promise<EligibleSaleForExchange[]> {
  return lookupEligibleSales(q);
}

export async function listExchanges(): Promise<ExchangeWithRelations[]> {
  return findExchanges();
}

export async function getExchangeById(id: number): Promise<ExchangeWithRelations> {
  const exchange = await findExchangeById(id);
  if (!exchange) {
    throw httpError(404, 'Cambio no encontrado');
  }
  return exchange;
}

export async function registerExchange(
  input: CreateExchangeInput,
  user: SessionUser
): Promise<ExchangeWithRelations> {
  return createExchangeRecord(input, user);
}
