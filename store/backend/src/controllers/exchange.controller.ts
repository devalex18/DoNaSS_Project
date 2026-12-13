import { Request, Response, NextFunction } from 'express';
import { httpError } from '../config/httpError';
import {
  serializeExchange,
  serializeExchangeList,
  serializeLookupSale,
} from '../serializers/exchange.serializer';
import {
  getExchangeById,
  listExchanges,
  lookupSalesForExchange,
  registerExchange,
} from '../services/exchange.service';
import { LookupExchangeSalesQuery } from '../validators/exchange.validator';

function parseExchangeId(rawId: string | undefined): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw httpError(400, 'ID de cambio inválido');
  }
  return id;
}

export async function lookup(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { q } = res.locals.validatedQuery as LookupExchangeSalesQuery;
    const sales = await lookupSalesForExchange(q);
    res.status(200).json(sales.map(serializeLookupSale));
  } catch (err) {
    next(err);
  }
}

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const exchanges = await listExchanges();
    res.status(200).json(serializeExchangeList(exchanges));
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseExchangeId(req.params.id);
    const exchange = await getExchangeById(id);
    res.status(200).json(serializeExchange(exchange));
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const exchange = await registerExchange(req.body, req.user!);
    res.status(201).json(serializeExchange(exchange));
  } catch (err) {
    next(err);
  }
}
