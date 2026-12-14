import { Request, Response, NextFunction } from 'express';
import { httpError } from '../config/httpError';
import { serializeSale, serializeSaleList } from '../serializers/sale.serializer';
import {
  addSalePayment,
  deliverLayaway,
  getSaleById,
  listSales,
  registerSale,
  registerSaleTracking,
} from '../services/sale.service';
import { ListSalesQuery } from '../validators/sale.validator';

function parseSaleId(rawId: string | undefined): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw httpError(400, 'ID de venta inválido');
  }
  return id;
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sale = await registerSale(req.body, req.user!.id);
    res.status(201).json(serializeSale(sale));
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filters = (res.locals.validatedQuery ?? {}) as ListSalesQuery;
    const sales = await listSales(req.user!, filters);
    res.status(200).json(serializeSaleList(sales));
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseSaleId(req.params.id);
    const sale = await getSaleById(id, req.user!);
    res.status(200).json(serializeSale(sale));
  } catch (err) {
    next(err);
  }
}

export async function addPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseSaleId(req.params.id);
    const sale = await addSalePayment(id, req.body, req.user!.id);
    res.status(201).json(serializeSale(sale));
  } catch (err) {
    next(err);
  }
}

export async function deliver(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseSaleId(req.params.id);
    const sale = await deliverLayaway(id, req.user!.id);
    res.status(200).json(serializeSale(sale));
  } catch (err) {
    next(err);
  }
}

export async function registerTracking(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = parseSaleId(req.params.id);
    const sale = await registerSaleTracking(id, req.body.trackingNumber, req.user!.id);
    res.status(200).json(serializeSale(sale));
  } catch (err) {
    next(err);
  }
}