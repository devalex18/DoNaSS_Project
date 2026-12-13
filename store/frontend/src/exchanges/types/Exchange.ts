import type { PaymentMethod } from '../../sales/types/Sale';

export type ExchangeReason = 'normal' | 'defecto_fabrica';

export interface LookupSaleItemDto {
  variantId: number;
  productName: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  exchangedCount: number;
  remainingQty: number;
  unitPrice: number;
}

export interface LookupSaleForExchangeDto {
  id: number;
  folio: string;
  type: string;
  status: string;
  createdAt: string;
  daysSinceSale: number;
  windowDays: {
    normal: number;
    defect: number;
  };
  customer: {
    id: number;
    name: string;
    phone: string;
  };
  items: LookupSaleItemDto[];
}

export interface ExchangeDto {
  id: number;
  folio: string;
  originalSale: {
    id: number;
    folio: string;
    createdAt: string;
    customer: {
      id: number;
      name: string;
      phone: string;
    };
  };
  returnedItem: {
    variantId: number;
    productName: string;
    sku: string;
    size: string;
    color: string;
  };
  newItem: {
    variantId: number;
    productName: string;
    sku: string;
    size: string;
    color: string;
    price: number;
  };
  reason: ExchangeReason;
  defectDescription: string | null;
  difference: number;
  payment: {
    id: number;
    amount: number;
    method: PaymentMethod;
    reference: string | null;
    paidAt: string;
  } | null;
  employee: {
    id: number;
    name: string;
  };
  authorizedBy: {
    id: number;
    name: string;
  } | null;
  createdAt: string;
  policy: string;
}

export interface CreateExchangePayload {
  saleId: number;
  returnedVariantId: number;
  newVariantId: number;
  reason: ExchangeReason;
  conditionConfirmed: boolean;
  defectDescription?: string | null;
  payment?: {
    method: PaymentMethod;
    reference?: string | null;
  } | null;
}
