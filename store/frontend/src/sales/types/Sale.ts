export type SaleType = 'venta' | 'apartado';
export type PaymentMethod = 'efectivo' | 'transferencia';

export interface SaleItemDto {
  id: number;
  variantId: number;
  productName: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface SalePaymentDto {
  id: number;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  paidAt: string;
}

export interface SaleDto {
  id: number;
  folio: string;
  type: SaleType;
  status: string;
  createdAt: string;
  dueDate: string | null;
  daysLeft: number | null;
  customer: {
    id: number;
    name: string;
    phone: string;
  };
  employee: {
    id: number;
    name: string;
  };
  items: SaleItemDto[];
  payments: SalePaymentDto[];
  total: number;
  paidAmount: number;
  balance: number;
  paymentStatus: 'pagada' | 'parcial' | 'pendiente';
  policy: string;
}

export interface CreateSalePayload {
  customerId: number;
  type: SaleType;
  isShipping: boolean;
  items: Array<{ variantId: number; quantity: number }>;
  payment: {
    method: PaymentMethod;
    amount: number;
    reference?: string | null;
  };
}

export interface AddPaymentPayload {
  method: PaymentMethod;
  amount: number;
  reference?: string | null;
}

export interface SaleListFilters {
  type?: SaleType;
  status?: string;
  customerId?: number;
}

export interface CommissionRateEntry {
  id: number;
  tipo: 'monto_fijo' | 'porcentaje';
  valor: number;
  amount: number;
  vigenteDesde: string;
  effectiveFrom: string;
}

export interface CommissionSettingsResponse {
  current: CommissionRateEntry;
  history: CommissionRateEntry[];
}

export interface CommissionReportFilters {
  employeeId?: number;
  from?: string;
  to?: string;
}

export interface CommissionReportResponse {
  filters: {
    employeeId: number | null;
    from: string | null;
    to: string | null;
  };
  currentCommissionPerSale: number;
  salesCount: number;
  totalSold: number;
  commissionEarned: number;
}
