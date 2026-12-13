import { EXCHANGE_WINDOW_DAYS, STORE_TICKET_POLICY } from '../config/constants';
import {
  calculateDaysSince,
  EligibleSaleForExchange,
  ExchangeWithRelations,
} from '../models/exchange.model';

export interface PublicExchangeDto {
  id: number;
  folio: string;
  originalSale: {
    id: number;
    folio: string;
    createdAt: Date;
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
  reason: string;
  defectDescription: string | null;
  difference: number;
  payment: {
    id: number;
    amount: number;
    method: string;
    reference: string | null;
    paidAt: Date;
  } | null;
  employee: {
    id: number;
    name: string;
  };
  authorizedBy: {
    id: number;
    name: string;
  } | null;
  createdAt: Date;
  policy: string;
}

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

export interface PublicLookupSaleDto {
  id: number;
  folio: string;
  type: string;
  status: string;
  createdAt: Date;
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

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function serializeExchange(exchange: ExchangeWithRelations): PublicExchangeDto {
  const payment = exchange.payments[0];

  return {
    id: exchange.id,
    folio: exchange.folio,
    originalSale: {
      id: exchange.sale.id,
      folio: exchange.sale.folio,
      createdAt: exchange.sale.createdAt,
      customer: {
        id: exchange.sale.customer.id,
        name: exchange.sale.customer.name,
        phone: exchange.sale.customer.phone,
      },
    },
    returnedItem: {
      variantId: exchange.returnedVariant.id,
      productName: exchange.returnedVariant.product.name,
      sku: exchange.returnedVariant.product.sku,
      size: exchange.returnedVariant.size,
      color: exchange.returnedVariant.color,
    },
    newItem: {
      variantId: exchange.newVariant.id,
      productName: exchange.newVariant.product.name,
      sku: exchange.newVariant.product.sku,
      size: exchange.newVariant.size,
      color: exchange.newVariant.color,
      price: roundMoney(Number(exchange.newVariant.product.price)),
    },
    reason: exchange.reason,
    defectDescription: exchange.defectDescription ?? null,
    difference: roundMoney(Number(exchange.difference)),
    payment: payment
      ? {
          id: payment.id,
          amount: roundMoney(Number(payment.amount)),
          method: payment.method,
          reference: payment.reference ?? null,
          paidAt: payment.paidAt,
        }
      : null,
    employee: {
      id: exchange.user.id,
      name: exchange.user.name,
    },
    authorizedBy: exchange.authorizedBy
      ? {
          id: exchange.authorizedBy.id,
          name: exchange.authorizedBy.name,
        }
      : null,
    createdAt: exchange.createdAt,
    policy: STORE_TICKET_POLICY,
  };
}

export function serializeExchangeList(exchanges: ExchangeWithRelations[]): PublicExchangeDto[] {
  return exchanges.map(serializeExchange);
}

export function serializeLookupSale(sale: EligibleSaleForExchange): PublicLookupSaleDto {
  return {
    id: sale.id,
    folio: sale.folio,
    type: sale.type,
    status: sale.status,
    createdAt: sale.createdAt,
    daysSinceSale: calculateDaysSince(sale.createdAt),
    windowDays: {
      normal: EXCHANGE_WINDOW_DAYS.NORMAL,
      defect: EXCHANGE_WINDOW_DAYS.DEFECT,
    },
    customer: {
      id: sale.customer.id,
      name: sale.customer.name,
      phone: sale.customer.phone,
    },
    items: sale.items.map((item) => {
      const exchangedCount = sale.exchanges.filter(
        (ex) => ex.returnedVariantId === item.variantId
      ).length;
      return {
        variantId: item.variantId,
        productName: item.variant.product.name,
        sku: item.variant.product.sku,
        size: item.variant.size,
        color: item.variant.color,
        quantity: item.quantity,
        exchangedCount,
        remainingQty: Math.max(0, item.quantity - exchangedCount),
        unitPrice: roundMoney(Number(item.unitPrice)),
      };
    }),
  };
}
