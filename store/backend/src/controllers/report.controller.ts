import { NextFunction, Request, Response } from 'express';
import { getSalesReport } from '../services/report.service';
import { parseSalesReportQuery } from '../validators/report.validator';

export async function getSalesReportController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const query = parseSalesReportQuery(req.query as Record<string, unknown>);
    const report = await getSalesReport(req.user!, query);
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}