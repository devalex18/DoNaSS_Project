import prisma from '../config/db';

export interface ReportSaleFilters {
  userId?: number;
  customerId?: number;
  type?: string;
  status?: string;
  from?: Date;
  to?: Date;
}

interface PrismaSaleDelegate {
  findMany(args: Record<string, unknown>): Promise<Array<Record<string, any>>>;
}

const saleDelegate = (prisma as unknown as { sale: PrismaSaleDelegate }).sale;

const REPORT_SALE_INCLUDE = {
  customer: { select: { id: true, name: true, phone: true } },
  user: { select: { id: true, name: true } },
  items: {
    include: {
      variant: {
        include: { product: true },
      },
    },
    orderBy: { id: 'asc' as const },
  },
  payments: {
    select: { id: true, amount: true, method: true, reference: true, paidAt: true },
    orderBy: { paidAt: 'asc' as const },
  },
};

export async function findSalesForReport(filters: ReportSaleFilters = {}) {
  const createdAtFilter =
    filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lte: filters.to } : {}),
          },
        }
      : {};

  return saleDelegate.findMany({
    where: {
      ...(filters.userId !== undefined ? { userId: filters.userId } : {}),
      ...(filters.type !== undefined ? { type: filters.type } : {}),
      ...(filters.status !== undefined ? { status: filters.status } : {}),
      ...(filters.customerId !== undefined ? { customerId: filters.customerId } : {}),
      ...createdAtFilter,
    },
    include: REPORT_SALE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

export type ReportSaleRecord = Awaited<ReturnType<typeof findSalesForReport>>[number];
export type ReportSaleItem = ReportSaleRecord['items'][number];