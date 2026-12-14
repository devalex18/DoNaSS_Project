import { buildEstafetaTrackingUrl, STORE_TICKET_POLICY } from '../config/constants';
import { calculateDaysLeft, SaleWithRelations } from '../models/sale.model';

export interface PublicShippingAddressDto {
  fullName: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
}

export interface PublicSaleItemDto {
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

export interface PublicSalePaymentDto {
  id: number;
  amount: number;
  method: string;
  reference: string | null;
  paidAt: Date;
}

export interface PublicSaleDto {
  id: number;
  folio: string;
  type: string;
  status: string;
  isShipping: boolean;
  shippingAddress: PublicShippingAddressDto | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shippedAt: Date | null;
  createdAt: Date;
  dueDate: Date | null;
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
  items: PublicSaleItemDto[];
  payments: PublicSalePaymentDto[];
  total: number;
  paidAmount: number;
  balance: number;
  paymentStatus: 'pagada' | 'parcial' | 'pendiente';
  policy: string;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function serializeSale(sale: SaleWithRelations): PublicSaleDto {
  const total = roundMoney(Number(sale.total));
  const payments = Array.isArray(sale.payments)
    ? sale.payments.map((p) => ({
        id: p.id,
        amount: roundMoney(Number(p.amount)),
        method: p.method,
        reference: p.reference ?? null,
        paidAt: p.paidAt,
      }))
    : [];

  const paidAmount = roundMoney(payments.reduce((sum, p) => sum + p.amount, 0));
  const balance = roundMoney(Math.max(0, total - paidAmount));

  const paymentStatus: PublicSaleDto['paymentStatus'] =
    balance <= 0 ? 'pagada' : paidAmount > 0 ? 'parcial' : 'pendiente';

  const items: PublicSaleItemDto[] = Array.isArray(sale.items)
    ? sale.items.map((item) => ({
        id: item.id,
        variantId: item.variantId,
        productName: item.variant.product.name,
        sku: item.variant.product.sku,
        size: item.variant.size,
        color: item.variant.color,
        quantity: item.quantity,
        unitPrice: roundMoney(Number(item.unitPrice)),
        subtotal: roundMoney(Number(item.subtotal)),
      }))
    : [];

    const shippingAddress: PublicShippingAddressDto | null =
    sale.isShipping &&
    sale.shippingFullName &&
    sale.shippingStreet &&
    sale.shippingNumber &&
    sale.shippingNeighborhood &&
    sale.shippingCity &&
    sale.shippingState &&
    sale.shippingZipCode &&
    sale.shippingPhone
      ? {
          fullName: sale.shippingFullName,
          street: sale.shippingStreet,
          number: sale.shippingNumber,
          neighborhood: sale.shippingNeighborhood,
          city: sale.shippingCity,
          state: sale.shippingState,
          zipCode: sale.shippingZipCode,
          phone: sale.shippingPhone,
        }
      : null;
      
  return {
    id: sale.id,
    folio: sale.folio,
    type: sale.type,
    status: sale.status,
    isShipping: sale.isShipping,
    shippingAddress,
    trackingNumber: sale.trackingNumber ?? null,
    trackingUrl: buildEstafetaTrackingUrl(sale.trackingNumber),
    shippedAt: sale.shippedAt ?? null,
    createdAt: sale.createdAt,
    dueDate: sale.dueDate ?? null,
    daysLeft: calculateDaysLeft(sale.dueDate ?? null),
    customer: {
      id: sale.customer.id,
      name: sale.customer.name,
      phone: sale.customer.phone,
    },
    employee: {
      id: sale.user.id,
      name: sale.user.name,
    },
    items,
    payments,
    total,
    paidAmount,
    balance,
    paymentStatus,
    policy: STORE_TICKET_POLICY,
  };
}

export function serializeSaleList(sales: SaleWithRelations[]): PublicSaleDto[] {
  return sales.map(serializeSale);
}