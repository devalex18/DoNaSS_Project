import { SALE_TYPES } from '../config/constants';
import { ReportSaleRecord } from '../models/report.model';

export interface SalesReportFiltersInput {
  employeeId?: number;
  customerId?: number;
  type?: string;
  status?: string;
  from?: string;
  to?: string;
}

export interface SerializedTopProduct {
  productId: number;
  variantId: number;
  sku: string | null;
  name: string;
  size: string;
  color: string;
  quantitySold: number;
  revenue: number;
}

export interface SerializedSaleItem {
  id: number;
  folio: string;
  type: string;
  status: string;
  isShipping: boolean;
  total: number;
  paidAmount: number;
  balance: number;
  createdAt: Date;
  customer: { id: number; name: string; phone: string };
  employee: { id: number; name: string };
}

export interface SalesReportPayload {
  filters: {
    employeeId: number | null;
    customerId: number | null;
    type: string | null;
    status: string | null;
    from: string | null;
    to: string | null;
  };
  summary: {
    salesCount: number;
    itemsCount: number;
    totalSold: number;
    totalCollected: number;
    pendingBalance: number;
    byType: {
      venta: { count: number; total: number };
      apartado: { count: number; total: number };
    };
    byStatus: Record<string, { count: number; total: number }>;
  };
  topProducts: SerializedTopProduct[];
  sales: SerializedSaleItem[];
}

interface ReportPaymentEntry {
  amount: unknown;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function serializeSalesReport(
  sales: ReportSaleRecord[],
  filters: SalesReportFiltersInput = {}
): SalesReportPayload {
  let totalSold = 0;
  let totalCollected = 0;
  let itemsCount = 0;

  const byType = {
    venta: { count: 0, total: 0 },
    apartado: { count: 0, total: 0 },
  };

  const byStatus: Record<string, { count: number; total: number }> = {};
  const productAgg = new Map<number, SerializedTopProduct>();

  const serializedSales: SerializedSaleItem[] = sales.map((sale: ReportSaleRecord) => {
    const saleTotal = roundMoney(Number(sale.total));
    const paidAmount = roundMoney(
      sale.payments.reduce(
        (sum: number, payment: ReportPaymentEntry) => sum + Number(payment.amount),
        0
      )
    );
    const balance = roundMoney(Math.max(0, saleTotal - paidAmount));

    totalSold = roundMoney(totalSold + saleTotal);
    totalCollected = roundMoney(totalCollected + paidAmount);

    if (sale.type === SALE_TYPES.LAYAWAY) {
      byType.apartado.count += 1;
      byType.apartado.total = roundMoney(byType.apartado.total + saleTotal);
    } else {
      byType.venta.count += 1;
      byType.venta.total = roundMoney(byType.venta.total + saleTotal);
    }

    const statusBucket = byStatus[sale.status] ?? { count: 0, total: 0 };
    statusBucket.count += 1;
    statusBucket.total = roundMoney(statusBucket.total + saleTotal);
    byStatus[sale.status] = statusBucket;

    for (const item of sale.items) {
      itemsCount += item.quantity;
      const subtotal = roundMoney(Number(item.subtotal));
      const existing = productAgg.get(item.variantId);
      if (existing) {
        existing.quantitySold += item.quantity;
        existing.revenue = roundMoney(existing.revenue + subtotal);
      } else {
        productAgg.set(item.variantId, {
          productId: item.variant.product.id,
          variantId: item.variant.id,
          sku: (item.variant.product as { sku?: string | null }).sku ?? null,
          name: item.variant.product.name,
          size: item.variant.size,
          color: item.variant.color,
          quantitySold: item.quantity,
          revenue: subtotal,
        });
      }
    }

    return {
      id: sale.id,
      folio: sale.folio,
      type: sale.type,
      status: sale.status,
      isShipping: sale.isShipping,
      total: saleTotal,
      paidAmount,
      balance,
      createdAt: sale.createdAt,
      customer: sale.customer,
      employee: sale.user,
    };
  });

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)
    .slice(0, 10);

  const pendingBalance = roundMoney(Math.max(0, totalSold - totalCollected));

  return {
    filters: {
      employeeId: filters.employeeId ?? null,
      customerId: filters.customerId ?? null,
      type: filters.type ?? null,
      status: filters.status ?? null,
      from: filters.from ?? null,
      to: filters.to ?? null,
    },
    summary: {
      salesCount: sales.length,
      itemsCount,
      totalSold,
      totalCollected,
      pendingBalance,
      byType,
      byStatus,
    },
    topProducts,
    sales: serializedSales,
  };
}