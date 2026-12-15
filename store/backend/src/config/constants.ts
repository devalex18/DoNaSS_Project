import config, { required } from './index';

export const ROLES = Object.freeze({
  ADMIN: 'administrador',
  EMPLOYEE: 'empleado',
} as const);

export type Role = (typeof ROLES)[keyof typeof ROLES];

const bcryptRounds = Number(required('BCRYPT_ROUNDS'));
const sessionTimeoutMin = Number(required('SESSION_TIMEOUT_MIN'));
const loginWindowMin = Number(required('LOGIN_WINDOW_MIN'));
const loginMaxAttempts = Number(required('LOGIN_MAX_ATTEMPTS'));

export const SECURITY = Object.freeze({
  BCRYPT_ROUNDS: bcryptRounds,
  SESSION_TIMEOUT_MS: sessionTimeoutMin * 60 * 1000,
  LOGIN_WINDOW_MS: loginWindowMin * 60 * 1000,
  LOGIN_MAX_ATTEMPTS: loginMaxAttempts,
  SESSION_COOKIE_NAME: 'store.sid',
});

const isProd = config.nodeEnv === 'production';

export const SESSION_COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: isProd,
  sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
});

export const SALE_TYPES = Object.freeze({
  SALE: 'venta',
  LAYAWAY: 'apartado',
} as const);

export const SALE_STATUS = Object.freeze({
  PAID: 'pagada',
  LAYAWAY: 'apartado',
  DELIVERED: 'entregada',
  SHIPPED: 'enviada',
  EXPIRED: 'vencida',
} as const);

export const ESTAFETA_TRACKING_REGEX = /^(\d{10}|\d{22})$/;

export function buildEstafetaTrackingUrl(trackingNumber: string | null | undefined): string | null {
  if (!trackingNumber) return null;
  return `https://cs.estafeta.com/es/Tracking/searchByGet?wayBill=${encodeURIComponent(trackingNumber)}&wayBillType=1&isShipmentDetail=False`;
}

export const PAYMENT_METHODS = Object.freeze({
  CASH: 'efectivo',
  TRANSFER: 'transferencia',
} as const);

export const LAYAWAY_DAYS = 30;

export const DEACTIVATION_REASONS = Object.freeze({
  NO_SUPPLY: 'sin_surtido',
  LOW_DEMAND: 'baja_demanda',
  OTHER: 'otro',
} as const);

export type DeactivationReason = (typeof DEACTIVATION_REASONS)[keyof typeof DEACTIVATION_REASONS];

export const EXCHANGE_REASONS = Object.freeze({
  NORMAL: 'normal',
  DEFECT: 'defecto_fabrica',
} as const);

export type ExchangeReason = (typeof EXCHANGE_REASONS)[keyof typeof EXCHANGE_REASONS];

export const EXCHANGE_WINDOW_DAYS = Object.freeze({
  NORMAL: Number(process.env.EXCHANGE_NORMAL_DAYS || 15),
  DEFECT: Number(process.env.EXCHANGE_DEFECT_DAYS || 30),
});

export const STORE_TICKET_POLICY = 'No se aceptan devoluciones ni reembolsos. Sólo cambios con etiquetas, en buen estado y presentando este ticket. Los apartados no liquidados vencen a los 30 días con pérdida del anticipo.';

const rawDefaultCommission = Number(process.env.DEFAULT_COMMISSION_AMOUNT ?? 0);

export const DEFAULT_COMMISSION_AMOUNT =
  Number.isFinite(rawDefaultCommission) && rawDefaultCommission >= 0
    ? Math.round(rawDefaultCommission * 100) / 100
    : 0;