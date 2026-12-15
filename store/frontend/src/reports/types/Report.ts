export interface SalesReportQuery {
  employeeId?: number;
  customerId?: number;
  type?: 'venta' | 'apartado' | '';
  status?: 'pagada' | 'apartado' | 'entregada' | 'vencida' | '';
  from?: string;
  to?: string;
}

export interface SalesReportTopProduct {
  productId: number;
  variantId: number;
  sku: string | null;
  name: string;
  size: string;
  color: string;
  quantitySold: number;
  revenue: number;
}

export interface SalesReportSaleItem {
  id: number;
  folio: string;
  type: string;
  status: string;
  total: number;
  paidAmount: number;
  balance: number;
  createdAt: string;
  customer: { id: number; name: string; phone: string };
  employee: { id: number; name: string };
}

export interface SalesReportResponse {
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
  topProducts: SalesReportTopProduct[];
  sales: SalesReportSaleItem[];
}
