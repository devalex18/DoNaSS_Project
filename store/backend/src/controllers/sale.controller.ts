import { Request, Response, NextFunction } from 'express';
import { httpError } from '../config/httpError';
import { serializeSale, serializeSaleList } from '../serializers/sale.serializer';
import { getSaleById, listSales, registerSale } from '../services/sale.service';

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
    const sales = await listSales(req.user!);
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