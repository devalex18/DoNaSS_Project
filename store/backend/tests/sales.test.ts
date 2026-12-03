import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    sale: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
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

describe('Ventas y Apartados (/api/sales)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});