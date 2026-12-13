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
    exchange: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import app from '../src/app';
import prisma from '../src/config/db';
import { getSessionCookie, mockAdminUser, mockEmployeeUser } from './helpers/testHelper';

const returnedVariant = {
  id: 10,
  productId: 1,
  size: 'M',
  color: 'Negro',
  stock: 4,
  reservedStock: 0,
  defectiveStock: 0,
  product: {
    id: 1,
    sku: 'DN-PLY-001',
    name: 'Playera Básica',
    price: 250,
    isActive: true,
  },
};

const higherVariant = {
  id: 20,
  productId: 2,
  size: 'G',
  color: 'Azul',
  stock: 5,
  reservedStock: 1,
  defectiveStock: 0,
  product: {
    id: 2,
    sku: 'DN-SUD-002',
    name: 'Sudadera Zip',
    price: 400,
    isActive: true,
  },
};

const cheaperVariant = {
  id: 30,
  productId: 3,
  size: 'CH',
  color: 'Blanco',
  stock: 3,
  reservedStock: 0,
  defectiveStock: 0,
  product: {
    id: 3,
    sku: 'DN-TOP-003',
    name: 'Top Ligero',
    price: 150,
    isActive: true,
  },
};

function makeSale(daysAgo = 2) {
  return {
    id: 100,
    folio: 'V-20261210-ABCD',
    type: 'venta',
    status: 'pagada',
    createdAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
    customer: { id: 1, name: 'Ana López', phone: '4491234567' },
    items: [
      {
        id: 1,
        saleId: 100,
        variantId: 10,
        quantity: 2,
        unitPrice: 250,
        subtotal: 500,
        variant: returnedVariant,
      },
    ],
    exchanges: [],
  };
}

describe('Cambios de prenda (/api/exchanges)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /api/exchanges rechaza peticiones sin sesión (401)', async () => {
    const res = await request(app).post('/api/exchanges').send({});
    expect(res.status).toBe(401);
  });

  it('POST /api/exchanges rechaza con 422 si falta confirmación (normal), descripción (defecto) o referencia (transferencia)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const missingCondition = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'normal',
        conditionConfirmed: false,
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const missingDefect = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'defecto_fabrica',
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    const missingRef = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'normal',
        conditionConfirmed: true,
        payment: { method: 'transferencia' },
      });

    expect(missingCondition.status).toBe(422);
    expect(missingDefect.status).toBe(422);
    expect(missingRef.status).toBe(422);
  });

  it('POST /api/exchanges rechaza con 422 si la prenda nueva cuesta menos que la devuelta', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: { findUnique: vi.fn().mockResolvedValue(makeSale(2)) },
        variant: { findUnique: vi.fn().mockResolvedValue(cheaperVariant) },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 30,
        reason: 'normal',
        conditionConfirmed: true,
      });

    expect(res.status).toBe(422);
  });

  it('POST /api/exchanges bloquea con 409 si la prenda nueva está agotada', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: { findUnique: vi.fn().mockResolvedValue(makeSale(2)) },
        variant: {
          findUnique: vi.fn().mockResolvedValue({ ...higherVariant, stock: 1, reservedStock: 1 }),
        },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'normal',
        conditionConfirmed: true,
        payment: { method: 'efectivo' },
      });

    expect(res.status).toBe(409);
  });

  it('POST /api/exchanges bloquea con 403 a empleado fuera de plazo (>15 días) y permite al administrador autorizarlo (201)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: { findUnique: vi.fn().mockResolvedValue(makeSale(20)) },
      };
      return callback(tx);
    });

    const empRes = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'normal',
        conditionConfirmed: true,
        payment: { method: 'efectivo' },
      });
    expect(empRes.status).toBe(403);

    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const oldSale = makeSale(20);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: { findUnique: vi.fn().mockResolvedValue(oldSale) },
        variant: {
          findUnique: vi.fn().mockResolvedValue(higherVariant),
          update: vi.fn().mockResolvedValue({}),
        },
        stockMovement: { create: vi.fn().mockResolvedValue({}) },
        exchange: {
          create: vi.fn().mockResolvedValue({
            id: 1,
            folio: 'C-20261212-1111',
            saleId: 100,
            returnedVariantId: 10,
            newVariantId: 20,
            userId: mockAdminUser.id,
            authorizedById: mockAdminUser.id,
            reason: 'normal',
            defectDescription: null,
            difference: 150,
            createdAt: new Date(),
            sale: oldSale,
            returnedVariant,
            newVariant: higherVariant,
            user: { id: mockAdminUser.id, name: mockAdminUser.name },
            authorizedBy: { id: mockAdminUser.id, name: mockAdminUser.name },
            payments: [
              {
                id: 10,
                amount: 150,
                method: 'efectivo',
                reference: null,
                paidAt: new Date(),
              },
            ],
          }),
        },
      };
      return callback(tx);
    });

    const adminRes = await request(app)
      .post('/api/exchanges')
      .set('Cookie', adminCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'normal',
        conditionConfirmed: true,
        payment: { method: 'efectivo' },
      });

    expect(adminRes.status).toBe(201);
    expect(adminRes.body.authorizedBy.id).toBe(mockAdminUser.id);
    expect(adminRes.body.difference).toBe(150);
  });

  it('POST /api/exchanges procesa cambio normal con diferencia de precio (201), suma stock a devuelta, descuenta a nueva y registra pago', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const variantUpdateMock = vi.fn().mockResolvedValue({});
    const movementCreateMock = vi.fn().mockResolvedValue({});
    const sale = makeSale(3);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: { findUnique: vi.fn().mockResolvedValue(sale) },
        variant: {
          findUnique: vi.fn().mockResolvedValue(higherVariant),
          update: variantUpdateMock,
        },
        stockMovement: { create: movementCreateMock },
        exchange: {
          create: vi.fn().mockResolvedValue({
            id: 2,
            folio: 'C-20261212-2222',
            saleId: 100,
            returnedVariantId: 10,
            newVariantId: 20,
            userId: mockEmployeeUser.id,
            authorizedById: null,
            reason: 'normal',
            defectDescription: null,
            difference: 150,
            createdAt: new Date(),
            sale,
            returnedVariant,
            newVariant: higherVariant,
            user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
            authorizedBy: null,
            payments: [
              {
                id: 11,
                amount: 150,
                method: 'transferencia',
                reference: 'TRF-555',
                paidAt: new Date(),
              },
            ],
          }),
        },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 20,
        reason: 'normal',
        conditionConfirmed: true,
        payment: { method: 'transferencia', reference: 'TRF-555' },
      });

    expect(res.status).toBe(201);
    expect(res.body.folio).toBe('C-20261212-2222');
    expect(res.body.difference).toBe(150);
    expect(res.body.payment.method).toBe('transferencia');
    expect(variantUpdateMock).toHaveBeenNthCalledWith(1, {
      where: { id: 10 },
      data: { stock: { increment: 1 } },
    });
    expect(variantUpdateMock).toHaveBeenNthCalledWith(2, {
      where: { id: 20 },
      data: { stock: { decrement: 1 } },
    });
    expect(movementCreateMock).toHaveBeenCalledTimes(2);
  });

  it('POST /api/exchanges procesa cambio por defecto de fábrica (201) marcando defectiveStock sin regresar a stock disponible', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const variantUpdateMock = vi.fn().mockResolvedValue({});
    const movementCreateMock = vi.fn().mockResolvedValue({});
    const samePriceVariant = {
      ...returnedVariant,
      id: 15,
      size: 'G',
      color: 'Rojo',
    };
    const sale = makeSale(5);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const tx = {
        sale: { findUnique: vi.fn().mockResolvedValue(sale) },
        variant: {
          findUnique: vi.fn().mockResolvedValue(samePriceVariant),
          update: variantUpdateMock,
        },
        stockMovement: { create: movementCreateMock },
        exchange: {
          create: vi.fn().mockResolvedValue({
            id: 3,
            folio: 'C-20261212-3333',
            saleId: 100,
            returnedVariantId: 10,
            newVariantId: 15,
            userId: mockEmployeeUser.id,
            authorizedById: null,
            reason: 'defecto_fabrica',
            defectDescription: 'Costura rota en manga izquierda',
            difference: 0,
            createdAt: new Date(),
            sale,
            returnedVariant,
            newVariant: samePriceVariant,
            user: { id: mockEmployeeUser.id, name: mockEmployeeUser.name },
            authorizedBy: null,
            payments: [],
          }),
        },
      };
      return callback(tx);
    });

    const res = await request(app)
      .post('/api/exchanges')
      .set('Cookie', empCookie)
      .send({
        saleId: 100,
        returnedVariantId: 10,
        newVariantId: 15,
        reason: 'defecto_fabrica',
        defectDescription: 'Costura rota en manga izquierda',
      });

    expect(res.status).toBe(201);
    expect(res.body.reason).toBe('defecto_fabrica');
    expect(res.body.defectDescription).toBe('Costura rota en manga izquierda');
    expect(res.body.difference).toBe(0);
    expect(variantUpdateMock).toHaveBeenNthCalledWith(1, {
      where: { id: 10 },
      data: { defectiveStock: { increment: 1 } },
    });
    expect(variantUpdateMock).toHaveBeenNthCalledWith(2, {
      where: { id: 15 },
      data: { stock: { decrement: 1 } },
    });
    expect(movementCreateMock).toHaveBeenCalledTimes(1);
  });
});
