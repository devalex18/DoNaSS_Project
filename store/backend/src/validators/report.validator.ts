import { SALE_STATUS, SALE_TYPES } from '../config/constants';
import { httpError } from '../config/httpError';
import { SalesReportQuery } from '../services/report.service';

const ALLOWED_SALE_TYPES = new Set<string>(Object.values(SALE_TYPES));
const ALLOWED_SALE_STATUSES = new Set<string>(Object.values(SALE_STATUS));

function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw httpError(422, `${fieldName} debe ser un entero positivo`);
  }
  return parsed;
}

function parseOptionalEnum(
  raw: unknown,
  fieldName: string,
  allowedValues: Set<string>
): string | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw httpError(422, `${fieldName} debe ser una cadena de texto`);
  }
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return undefined;
  if (!allowedValues.has(normalized)) {
    throw httpError(
      422,
      `${fieldName} inválido. Valores permitidos: ${Array.from(allowedValues).join(', ')}`
    );
  }
  return normalized;
}

function parseOptionalDate(raw: unknown, fieldName: string): string | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw httpError(422, `${fieldName} debe ser una fecha válida`);
  }
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsedDate = new Date(trimmed);
  if (Number.isNaN(parsedDate.getTime())) {
    throw httpError(422, `${fieldName} debe tener un formato de fecha válido`);
  }
  return trimmed;
}

export function parseSalesReportQuery(rawQuery: Record<string, unknown>): SalesReportQuery {
  const employeeId = parseOptionalPositiveInt(rawQuery.employeeId, 'employeeId');
  const customerId = parseOptionalPositiveInt(rawQuery.customerId, 'customerId');
  const type = parseOptionalEnum(rawQuery.type, 'type', ALLOWED_SALE_TYPES);
  const status = parseOptionalEnum(rawQuery.status, 'status', ALLOWED_SALE_STATUSES);
  const from = parseOptionalDate(rawQuery.from, 'from');
  const to = parseOptionalDate(rawQuery.to, 'to');

  if (from && to && new Date(from).getTime() > new Date(to).getTime()) {
    throw httpError(422, 'from no puede ser mayor que to');
  }

  return {
    ...(employeeId !== undefined ? { employeeId } : {}),
    ...(customerId !== undefined ? { customerId } : {}),
    ...(type !== undefined ? { type } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  };
}