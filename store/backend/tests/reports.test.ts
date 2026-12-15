import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    sale: {
      findMany: vi.fn(),
    },
  },
}));

import app from '../src/app';
import prisma from '../src/config/db';
import { getSessionCookie, mockAdminUser, mockEmployeeUser } from './helpers/testHelper';

const baseVariant = {
  id: 10,
  productId: 1,
  sku: 'DN-PLY-001',
  size: 'M',
  color: 'Negro',
  stock: 5,
  reservedStock: 1,
  defectiveStock: 0,
  product: {
    id: 1,
    sku: 'DN-PLY-001',
    name: 'Playera Oversize',
    price: 250,
    isActive: true,
  },
};

function buildSale(overrides: Partial<Record<string, any>> = {}) {
  const createdAt = new Date('2026-12-10T15:00:00.000Z');
  return {
    id: 200,
    customerId: 1,
    userId: mockEmployeeUser.id,
    folio: 'V-20261210-0001',
    type: 'venta',
    status: 'pagada',
    isShipping: false,
    total: 500,
    createdAt,
    dueDate: null,
    customer: { id: 1, name: 'Ana López', phone: '4491234567' },
    user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
    items: [
      {
        id: 1,
        saleId: 200,
        variantId: 10,
        quantity: 2,
        unitPrice: 250,
        subtotal: 500,
        variant: baseVariant,
      },
    ],
    payments: [
      {
        id: 1,
        saleId: 200,
        userId: mockEmployeeUser.id,
        amount: 500,
        method: 'efectivo',
        reference: null,
        paidAt: createdAt,
      },
    ],
    ...overrides,
  };
}

describe('Reportes de Ventas (/api/reports/sales)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rechaza peticiones sin sesión (401)', async () => {
    const res = await request(app).get('/api/reports/sales');
    expect(res.status).toBe(401);
  });

  it('rechaza a un usuario sin rol admin (403)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const res = await request(app).get('/api/reports/sales').set('Cookie', empCookie);
    expect(res.status).toBe(403);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
  });

  it('rechaza con 422 si employeeId o customerId no son enteros positivos', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const res = await request(app)
      .get('/api/reports/sales')
      .query({ employeeId: 'abc' })
      .set('Cookie', adminCookie);

    expect(res.status).toBe(422);
    expect(res.body.message).toBe('employeeId debe ser un entero positivo');
  });

  it('rechaza con 422 si type, status o el rango de fechas from/to son inválidos', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const invalidType = await request(app)
      .get('/api/reports/sales')
      .query({ type: 'invalido' })
      .set('Cookie', adminCookie);
    expect(invalidType.status).toBe(422);
    expect(typeof invalidType.body.message).toBe('string');

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const invalidRange = await request(app)
      .get('/api/reports/sales')
      .query({ from: '2026-12-31', to: '2026-12-01' })
      .set('Cookie', adminCookie);
    expect(invalidRange.status).toBe(422);
    expect(invalidRange.body.message).toBe('from no puede ser mayor que to');
  });

  it('calcula summary, topProducts y sales aplicando filtros para administrador (200)', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const paidSale = buildSale({
      id: 301,
      folio: 'V-20261210-0001',
      type: 'venta',
      status: 'pagada',
      total: 500,
      payments: [
        {
          id: 1,
          saleId: 301,
          userId: mockEmployeeUser.id,
          amount: 500,
          method: 'efectivo',
          reference: null,
          paidAt: new Date('2026-12-10T15:00:00.000Z'),
        },
      ],
    });

    const partialLayaway = buildSale({
      id: 302,
      folio: 'A-20261210-0002',
      type: 'apartado',
      status: 'apartado',
      total: 250,
      items: [
        {
          id: 2,
          saleId: 302,
          variantId: 10,
          quantity: 1,
          unitPrice: 250,
          subtotal: 250,
          variant: baseVariant,
        },
      ],
      payments: [
        {
          id: 2,
          saleId: 302,
          userId: mockEmployeeUser.id,
          amount: 100,
          method: 'efectivo',
          reference: null,
          paidAt: new Date('2026-12-10T15:00:00.000Z'),
        },
      ],
    });

    const findManyMock = vi.fn().mockResolvedValueOnce([paidSale, partialLayaway]);
    (prisma as any).sale.findMany = findManyMock;

    const fromIso = '2026-12-01T00:00:00.000Z';
    const toIso = '2026-12-31T23:59:59.999Z';

    const res = await request(app)
      .get('/api/reports/sales')
      .query({ employeeId: mockEmployeeUser.id, from: fromIso, to: toIso })
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.summary.salesCount).toBe(2);
    expect(res.body.summary.itemsCount).toBe(3);
    expect(res.body.summary.totalSold).toBe(750);
    expect(res.body.summary.totalCollected).toBe(600);
    expect(res.body.summary.pendingBalance).toBe(150);
    expect(res.body.summary.byType.venta).toEqual({ count: 1, total: 500 });
    expect(res.body.summary.byType.apartado).toEqual({ count: 1, total: 250 });
    expect(res.body.summary.byStatus.pagada).toEqual({ count: 1, total: 500 });
    expect(res.body.summary.byStatus.apartado).toEqual({ count: 1, total: 250 });
    expect(res.body.topProducts[0]).toMatchObject({
      variantId: 10,
      name: 'Playera Oversize',
      quantitySold: 3,
      revenue: 750,
    });
    expect(res.body.sales).toHaveLength(2);
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: mockEmployeeUser.id,
          createdAt: {
            gte: new Date(fromIso),
            lte: new Date(toIso),
          },
        }),
      })
    );
  });

  it('expande fechas YYYY-MM-DD al inicio y fin del día en from/to', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const findManyMock = vi.fn().mockResolvedValueOnce([]);
    (prisma as any).sale.findMany = findManyMock;

    const res = await request(app)
      .get('/api/reports/sales')
      .query({ from: '2026-12-10', to: '2026-12-10' })
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: {
            gte: new Date('2026-12-10T00:00:00.000Z'),
            lte: new Date('2026-12-10T23:59:59.999Z'),
          },
        }),
      })
    );
  });
});