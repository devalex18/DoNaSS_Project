import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const commissionRows: Array<{
  id: number;
  tipo: string;
  valor: number;
  vigenteDesde: Date;
}> = [];
let nextCommissionId = 1;

vi.mock('../src/config/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    sale: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    commissionConfig: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import app from '../src/app';
import prisma from '../src/config/db';
import { STORE_TICKET_POLICY } from '../src/config/constants';
import { getSessionCookie, mockAdminUser, mockEmployeeUser } from './helpers/testHelper';

const baseVariant = {
  id: 10,
  productId: 1,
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

function buildPaidSale(overrides: Partial<Record<string, any>> = {}) {
  const defaultCreatedAt = new Date(Date.now() - 60 * 1000);
  return {
    id: 200,
    customerId: 1,
    userId: mockEmployeeUser.id,
    folio: 'V-20261210-0001',
    type: 'venta',
    status: 'pagada',
    isShipping: false,
    total: 250,
    createdAt: defaultCreatedAt,
    dueDate: null,
    customer: { id: 1, name: 'Ana López', phone: '4491234567' },
    user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
    items: [
      {
        id: 1,
        saleId: 200,
        variantId: 10,
        quantity: 1,
        unitPrice: 250,
        subtotal: 250,
        variant: baseVariant,
      },
    ],
    payments: [
      {
        id: 1,
        saleId: 200,
        userId: mockEmployeeUser.id,
        amount: 250,
        method: 'efectivo',
        reference: null,
        paidAt: defaultCreatedAt,
      },
    ],
    ...overrides,
  };
}

function setupCommissionConfigMocks() {
  commissionRows.length = 0;
  nextCommissionId = 1;

  vi.mocked(prisma.commissionConfig.create).mockImplementation(async ({ data }: any) => {
    const row = {
      id: nextCommissionId++,
      tipo: data.tipo ?? 'monto_fijo',
      valor: Number(data.valor),
      vigenteDesde: data.vigenteDesde ? new Date(data.vigenteDesde) : new Date(),
    };
    commissionRows.push(row);
    return row as any;
  });

  vi.mocked(prisma.commissionConfig.findMany).mockImplementation(async () => {
    return [...commissionRows].sort(
      (a, b) => b.vigenteDesde.getTime() - a.vigenteDesde.getTime() || b.id - a.id
    ) as any;
  });

  vi.mocked(prisma.commissionConfig.findFirst).mockImplementation(async (args: any = {}) => {
    const sorted = [...commissionRows].sort(
      (a, b) => b.vigenteDesde.getTime() - a.vigenteDesde.getTime() || b.id - a.id
    );

    if (args?.where?.vigenteDesde?.lte) {
      const targetTime = new Date(args.where.vigenteDesde.lte).getTime();
      const match = sorted.find((r) => r.vigenteDesde.getTime() <= targetTime);
      return (match ?? sorted[sorted.length - 1] ?? null) as any;
    }

    return (sorted[0] ?? null) as any;
  });
}

describe('Ventas y Apartados (/api/sales)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupCommissionConfigMocks();
  });

  it('POST /api/sales rechaza peticiones sin sesión (401)', async () => {
    const res = await request(app).post('/api/sales').send({});
    expect(res.status).toBe(401);
  });

  it('POST /api/sales rechaza con 422 prendas vacías, transferencia sin referencia o campos manipulados (total/userId)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const emptyItems = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'venta',
        items: [],
        payment: { method: 'efectivo', amount: 250 },
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const missingRef = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'venta',
        items: [{ variantId: 10, quantity: 1 }],
        payment: { method: 'transferencia', amount: 250 },
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const tampered = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        userId: 999,
        total: 1,
        type: 'venta',
        items: [{ variantId: 10, quantity: 1 }],
        payment: { method: 'efectivo', amount: 250 },
      });

    expect(emptyItems.status).toBe(422);
    expect(missingRef.status).toBe(422);
    expect(missingRef.body.errors.some((e: any) => e.field === 'payment.reference')).toBe(true);
    expect(tampered.status).toBe(422);
  });

  it('POST /api/sales bloquea con 409 si la prenda está agotada o sin stock disponible (stock - reservedStock)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        customer: { findUnique: vi.fn().mockResolvedValue({ id: 1, name: 'Ana', phone: '4491234567' }) },
        variant: {
          findMany: vi.fn().mockResolvedValue([{ ...baseVariant, stock: 2, reservedStock: 2 }]),
        },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'venta',
        items: [{ variantId: 10, quantity: 1 }],
        payment: { method: 'efectivo', amount: 250 },
      });

    expect(res.status).toBe(409);
  });

  it('POST /api/sales rechaza con 422 si el pago excede el total o no cubre una venta de contado', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        customer: { findUnique: vi.fn().mockResolvedValue({ id: 1, name: 'Ana', phone: '4491234567' }) },
        variant: { findMany: vi.fn().mockResolvedValue([baseVariant]) },
      };
      return callback(tx);
    });

    const overpay = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'venta',
        items: [{ variantId: 10, quantity: 1 }],
        payment: { method: 'efectivo', amount: 500 },
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        customer: { findUnique: vi.fn().mockResolvedValue({ id: 1, name: 'Ana', phone: '4491234567' }) },
        variant: { findMany: vi.fn().mockResolvedValue([baseVariant]) },
      };
      return callback(tx);
    });

    const underpay = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'venta',
        items: [{ variantId: 10, quantity: 1 }],
        payment: { method: 'efectivo', amount: 100 },
      });

    expect(overpay.status).toBe(422);
    expect(underpay.status).toBe(422);
  });

  it('POST /api/sales registra venta de contado (201), descuenta stock, registra movimiento y devuelve ticket con política', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const variantUpdateMock = vi.fn().mockResolvedValue({});
    const movementCreateMock = vi.fn().mockResolvedValue({});
    const saleCreateMock = vi.fn().mockResolvedValue({
      id: 100,
      customerId: 1,
      userId: mockEmployeeUser.id,
      folio: 'V-20261202-ABCD',
      type: 'venta',
      status: 'pagada',
      isShipping: false,
      total: 500,
      createdAt: new Date('2026-12-02T20:00:00Z'),
      dueDate: null,
      customer: { id: 1, name: 'Ana López', phone: '4491234567' },
      user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
      items: [
        {
          id: 1,
          saleId: 100,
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
          saleId: 100,
          userId: mockEmployeeUser.id,
          amount: 500,
          method: 'efectivo',
          reference: null,
          paidAt: new Date('2026-12-02T20:00:00Z'),
        },
      ],
    });

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        customer: { findUnique: vi.fn().mockResolvedValue({ id: 1, name: 'Ana López', phone: '4491234567' }) },
        variant: {
          findMany: vi.fn().mockResolvedValue([baseVariant]),
          update: variantUpdateMock,
        },
        stockMovement: { create: movementCreateMock },
        sale: { create: saleCreateMock },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'venta',
        items: [{ variantId: 10, quantity: 2 }],
        payment: { method: 'efectivo', amount: 500 },
      });

    expect(res.status).toBe(201);
    expect(res.body.folio).toBe('V-20261202-ABCD');
    expect(res.body.status).toBe('pagada');
    expect(res.body.total).toBe(500);
    expect(res.body.paidAmount).toBe(500);
    expect(res.body.balance).toBe(0);
    expect(res.body.employee.name).toBe(mockEmployeeUser.name);
    expect(res.body.policy).toBe(STORE_TICKET_POLICY);
    expect(variantUpdateMock).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { stock: { decrement: 2 } },
    });
    expect(movementCreateMock).toHaveBeenCalledWith({
      data: {
        variantId: 10,
        userId: mockEmployeeUser.id,
        previousValue: 5,
        newValue: 3,
        reason: 'venta',
      },
    });
  });

  it('POST /api/sales registra apartado con transferencia (201), reserva stock y fija vencimiento a 30 días', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const variantUpdateMock = vi.fn().mockResolvedValue({});
    const movementCreateMock = vi.fn().mockResolvedValue({});
    const expectedDue = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const saleCreateMock = vi.fn().mockImplementation(async ({ data }: any) => ({
      id: 101,
      customerId: data.customerId,
      userId: data.userId,
      folio: data.folio,
      type: data.type,
      status: data.status,
      isShipping: data.isShipping,
      total: data.total,
      createdAt: new Date(),
      dueDate: data.dueDate,
      customer: { id: 1, name: 'Ana López', phone: '4491234567' },
      user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
      items: [
        {
          id: 2,
          saleId: 101,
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
          saleId: 101,
          userId: mockEmployeeUser.id,
          amount: 100,
          method: 'transferencia',
          reference: 'TRF-9988',
          paidAt: new Date(),
        },
      ],
    }));

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        customer: { findUnique: vi.fn().mockResolvedValue({ id: 1, name: 'Ana López', phone: '4491234567' }) },
        variant: {
          findMany: vi.fn().mockResolvedValue([baseVariant]),
          update: variantUpdateMock,
        },
        stockMovement: { create: movementCreateMock },
        sale: { create: saleCreateMock },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/sales')
      .set('Cookie', empCookie)
      .send({
        customerId: 1,
        type: 'apartado',
        items: [{ variantId: 10, quantity: 1 }],
        payment: { method: 'transferencia', amount: 100, reference: 'TRF-9988' },
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('apartado');
    expect(res.body.total).toBe(250);
    expect(res.body.paidAmount).toBe(100);
    expect(res.body.balance).toBe(150);
    expect(res.body.paymentStatus).toBe('parcial');
    expect(new Date(res.body.dueDate).getUTCDate()).toBe(expectedDue.getUTCDate());
    expect(variantUpdateMock).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { reservedStock: { increment: 1 } },
    });
  });

  it('GET /api/sales filtra por employeeId y rango de fechas (from/to) para administrador', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const findManyMock = vi.fn().mockResolvedValue([buildPaidSale({ id: 201 })]);
    vi.mocked(prisma.sale.findMany).mockImplementationOnce(findManyMock);

    const fromIso = '2026-12-01T00:00:00.000Z';
    const toIso = '2026-12-31T23:59:59.999Z';

    const res = await request(app)
      .get('/api/sales')
      .query({ employeeId: mockEmployeeUser.id, from: fromIso, to: toIso })
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].employee.id).toBe(mockEmployeeUser.id);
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

  it('GET /api/sales/:id permite ver su ticket al empleado o admin (200) y bloquea ventas ajenas con 403 (CAS-16)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    const adminCookie = await getSessionCookie(mockAdminUser);

    const otherEmployeesSale = {
      id: 50,
      customerId: 1,
      userId: 999,
      folio: 'V-20261202-9999',
      type: 'venta',
      status: 'pagada',
      isShipping: false,
      total: 250,
      createdAt: new Date(),
      dueDate: null,
      customer: { id: 1, name: 'Ana', phone: '4491234567' },
      user: { id: 999, name: 'Otro Empleado' },
      items: [],
      payments: [],
    };

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    vi.mocked(prisma.sale.findUnique).mockResolvedValueOnce(otherEmployeesSale as any);
    const forbidden = await request(app).get('/api/sales/50').set('Cookie', empCookie);
    expect(forbidden.status).toBe(403);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    vi.mocked(prisma.sale.findUnique).mockResolvedValueOnce(otherEmployeesSale as any);
    const adminAllowed = await request(app).get('/api/sales/50').set('Cookie', adminCookie);
    expect(adminAllowed.status).toBe(200);
    expect(adminAllowed.body.folio).toBe('V-20261202-9999');
  });

  it('POST /api/sales/:id/payments rechaza con 422 transferencia sin referencia o abono mayor al saldo pendiente', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const missingRef = await request(app)
      .post('/api/sales/101/payments')
      .set('Cookie', empCookie)
      .send({ method: 'transferencia', amount: 50 });

    expect(missingRef.status).toBe(422);
    expect(missingRef.body.errors.some((e: any) => e.field === 'reference')).toBe(true);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: {
          findUnique: vi.fn().mockResolvedValue({
            id: 101,
            customerId: 1,
            userId: mockEmployeeUser.id,
            folio: 'A-20261202-ABCD',
            type: 'apartado',
            status: 'apartado',
            isShipping: false,
            total: 250,
            createdAt: new Date(),
            dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
            customer: { id: 1, name: 'Ana López', phone: '4491234567' },
            user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
            items: [{ id: 1, saleId: 101, variantId: 10, quantity: 1, unitPrice: 250, subtotal: 250, variant: baseVariant }],
            payments: [{ id: 1, saleId: 101, userId: mockEmployeeUser.id, amount: 100, method: 'efectivo', reference: null, paidAt: new Date() }],
          }),
        },
      };
      return callback(tx);
    });

    const overpay = await request(app)
      .post('/api/sales/101/payments')
      .set('Cookie', empCookie)
      .send({ method: 'efectivo', amount: 200 });

    expect(overpay.status).toBe(422);
  });

  it('POST /api/sales/:id/payments rechaza con 409 abonos en un apartado vencido', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: {
          findUnique: vi.fn().mockResolvedValue({
            id: 101,
            customerId: 1,
            userId: mockEmployeeUser.id,
            folio: 'A-20261101-EXP',
            type: 'apartado',
            status: 'apartado',
            isShipping: false,
            total: 250,
            createdAt: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000),
            dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            customer: { id: 1, name: 'Ana López', phone: '4491234567' },
            user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
            items: [],
            payments: [{ id: 1, saleId: 101, userId: mockEmployeeUser.id, amount: 100, method: 'efectivo', reference: null, paidAt: new Date() }],
          }),
        },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/sales/101/payments')
      .set('Cookie', empCookie)
      .send({ method: 'efectivo', amount: 50 });

    expect(res.status).toBe(409);
  });

  it('POST /api/sales/:id/payments registra abono parcial y luego liquida el apartado cambiando estado a pagada (201)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    const futureDue = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

    const layawayBase = {
      id: 101,
      customerId: 1,
      userId: mockEmployeeUser.id,
      folio: 'A-20261202-ABCD',
      type: 'apartado',
      status: 'apartado',
      isShipping: false,
      total: 250,
      createdAt: new Date(),
      dueDate: futureDue,
      customer: { id: 1, name: 'Ana López', phone: '4491234567' },
      user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
      items: [{ id: 1, saleId: 101, variantId: 10, quantity: 1, unitPrice: 250, subtotal: 250, variant: baseVariant }],
    };

    const payment1 = { id: 1, saleId: 101, userId: mockEmployeeUser.id, amount: 100, method: 'efectivo', reference: null, paidAt: new Date() };
    const payment2 = { id: 2, saleId: 101, userId: mockEmployeeUser.id, amount: 50, method: 'transferencia', reference: 'TRF-111', paidAt: new Date() };
    const payment3 = { id: 3, saleId: 101, userId: mockEmployeeUser.id, amount: 100, method: 'efectivo', reference: null, paidAt: new Date() };

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const findUniqueMock = vi
        .fn()
        .mockResolvedValueOnce({ ...layawayBase, payments: [payment1] })
        .mockResolvedValueOnce({ ...layawayBase, payments: [payment1, payment2] });
      const tx = {
        sale: { findUnique: findUniqueMock, update: vi.fn() },
        payment: { create: vi.fn().mockResolvedValue(payment2) },
      };
      return callback(tx);
    });

    const partialRes = await request(app)
      .post('/api/sales/101/payments')
      .set('Cookie', empCookie)
      .send({ method: 'transferencia', amount: 50, reference: 'TRF-111' });

    expect(partialRes.status).toBe(201);
    expect(partialRes.body.status).toBe('apartado');
    expect(partialRes.body.paidAmount).toBe(150);
    expect(partialRes.body.balance).toBe(100);
    expect(partialRes.body.paymentStatus).toBe('parcial');
    expect(partialRes.body.daysLeft).toBeGreaterThanOrEqual(14);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const saleUpdateMock = vi.fn().mockResolvedValue({});
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const findUniqueMock = vi
        .fn()
        .mockResolvedValueOnce({ ...layawayBase, payments: [payment1, payment2] })
        .mockResolvedValueOnce({
          ...layawayBase,
          status: 'pagada',
          payments: [payment1, payment2, payment3],
        });
      const tx = {
        sale: { findUnique: findUniqueMock, update: saleUpdateMock },
        payment: { create: vi.fn().mockResolvedValue(payment3) },
      };
      return callback(tx);
    });

    const finalRes = await request(app)
      .post('/api/sales/101/payments')
      .set('Cookie', empCookie)
      .send({ method: 'efectivo', amount: 100 });

    expect(finalRes.status).toBe(201);
    expect(finalRes.body.status).toBe('pagada');
    expect(finalRes.body.paidAmount).toBe(250);
    expect(finalRes.body.balance).toBe(0);
    expect(finalRes.body.paymentStatus).toBe('pagada');
    expect(saleUpdateMock).toHaveBeenCalledWith({
      where: { id: 101 },
      data: { status: 'pagada' },
    });
  });

  it('PATCH /api/sales/:id/deliver rechaza con 409 si el apartado aún tiene saldo pendiente', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: {
          findUnique: vi.fn().mockResolvedValue({
            id: 101,
            customerId: 1,
            userId: mockEmployeeUser.id,
            folio: 'A-20261202-ABCD',
            type: 'apartado',
            status: 'apartado',
            isShipping: false,
            total: 250,
            createdAt: new Date(),
            dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
            customer: { id: 1, name: 'Ana López', phone: '4491234567' },
            user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
            items: [],
            payments: [],
          }),
        },
      };
      return callback(tx);
    });

    const res = await request(app)
      .patch('/api/sales/101/deliver')
      .set('Cookie', empCookie);

    expect(res.status).toBe(409);
  });

  it('PATCH /api/sales/:id/deliver marca apartado liquidado como entregado (200), descuenta stock y reservedStock', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const variantUpdateMock = vi.fn().mockResolvedValue({});
    const movementCreateMock = vi.fn().mockResolvedValue({});

    const paidLayaway = {
      id: 101,
      customerId: 1,
      userId: mockEmployeeUser.id,
      folio: 'A-20261202-ABCD',
      type: 'apartado',
      status: 'pagada',
      isShipping: false,
      total: 250,
      createdAt: new Date(),
      dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      customer: { id: 1, name: 'Ana López', phone: '4491234567' },
      user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
      items: [
        {
          id: 1,
          saleId: 101,
          variantId: 10,
          quantity: 1,
          unitPrice: 250,
          subtotal: 250,
          variant: baseVariant,
        },
      ],
      payments: [
        { id: 1, saleId: 101, userId: mockEmployeeUser.id, amount: 250, method: 'efectivo', reference: null, paidAt: new Date() },
      ],
    };

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: {
          findUnique: vi.fn().mockResolvedValue(paidLayaway),
          update: vi.fn().mockResolvedValue({ ...paidLayaway, status: 'entregada' }),
        },
        variant: { update: variantUpdateMock },
        stockMovement: { create: movementCreateMock },
      };
      return callback(tx);
    });

    const res = await request(app)
      .patch('/api/sales/101/deliver')
      .set('Cookie', empCookie);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('entregada');
    expect(variantUpdateMock).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { stock: { decrement: 1 }, reservedStock: { decrement: 1 } },
    });
    expect(movementCreateMock).toHaveBeenCalledWith({
      data: {
        variantId: 10,
        userId: mockEmployeeUser.id,
        previousValue: 5,
        newValue: 4,
        reason: 'venta',
      },
    });
  });

  it('/api/sales/commission/settings rechaza a no-admin (403) y permite al admin consultar y actualizar (200)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    const adminCookie = await getSessionCookie(mockAdminUser);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const forbidden = await request(app)
      .get('/api/sales/commission/settings')
      .set('Cookie', empCookie);
    expect(forbidden.status).toBe(403);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const initialGet = await request(app)
      .get('/api/sales/commission/settings')
      .set('Cookie', adminCookie);
    expect(initialGet.status).toBe(200);
    expect(initialGet.body.current.amount).toBe(0);
    expect(Array.isArray(initialGet.body.history)).toBe(true);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const putRes = await request(app)
      .put('/api/sales/commission/settings')
      .set('Cookie', adminCookie)
      .send({ amount: 25 });
    expect(putRes.status).toBe(200);
    expect(putRes.body.current.amount).toBe(25);
    expect(putRes.body.history).toHaveLength(1);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const secondPutRes = await request(app)
      .put('/api/sales/commission/settings')
      .set('Cookie', adminCookie)
      .send({ amount: 30 });
    expect(secondPutRes.status).toBe(200);
    expect(secondPutRes.body.current.amount).toBe(30);
    expect(secondPutRes.body.history).toHaveLength(2);
  });

  it('GET /api/sales/commission/report calcula salesCount, totalSold y commissionEarned sobre ventas elegibles', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    await request(app)
      .put('/api/sales/commission/settings')
      .set('Cookie', adminCookie)
      .send({ amount: 20 });

    const saleCreatedAt = new Date(Date.now() + 1000);
    const sale1 = buildPaidSale({ id: 301, total: 250, createdAt: saleCreatedAt });
    const sale2 = buildPaidSale({
      id: 302,
      total: 500,
      createdAt: saleCreatedAt,
      payments: [
        {
          id: 2,
          saleId: 302,
          userId: mockEmployeeUser.id,
          amount: 500,
          method: 'efectivo',
          reference: null,
          paidAt: saleCreatedAt,
        },
      ],
    });
    const unpaidLayaway = buildPaidSale({
      id: 303,
      type: 'apartado',
      status: 'apartado',
      total: 250,
      createdAt: saleCreatedAt,
      payments: [
        {
          id: 3,
          saleId: 303,
          userId: mockEmployeeUser.id,
          amount: 100,
          method: 'efectivo',
          reference: null,
          paidAt: saleCreatedAt,
        },
      ],
    });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    vi.mocked(prisma.sale.findMany).mockResolvedValueOnce([sale1, sale2, unpaidLayaway] as any);

    const res = await request(app)
      .get('/api/sales/commission/report')
      .query({ employeeId: mockEmployeeUser.id })
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.salesCount).toBe(2);
    expect(res.body.totalSold).toBe(750);
    expect(res.body.commissionEarned).toBe(40);
  });
});