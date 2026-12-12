import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import app from '../src/app';
import prisma from '../src/config/db';
import {
  mockAdminUser,
  mockEmployeeUser,
  getSessionCookie,
} from './helpers/testHelper';

describe('Productos (/api/products)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /api/products rechaza con 403 cuando un empleado intenta dar de alta un producto', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const res = await request(app)
      .post('/api/products')
      .set('Cookie', empCookie)
      .send({
        name: 'Pantalon Mezclilla',
        price: 450,
        minStock: 3,
        variants: [{ size: '32', color: 'Azul', stock: 10 }],
      });

    expect(res.status).toBe(403);
  });

  it('POST /api/products rechaza con 422 un precio negativo o un producto sin nombre', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockAdminUser as any);

    const resNegativePrice = await request(app)
      .post('/api/products')
      .set('Cookie', adminCookie)
      .send({
        name: 'Playera Basica',
        price: -50,
        minStock: 2,
        variants: [{ size: 'M', color: 'Negro', stock: 5 }],
      });

    const resMissingName = await request(app)
      .post('/api/products')
      .set('Cookie', adminCookie)
      .send({
        price: 250,
        minStock: 2,
        variants: [{ size: 'M', color: 'Negro', stock: 5 }],
      });

    expect(resNegativePrice.status).toBe(422);
    expect(resNegativePrice.body.errors.some((e: any) => e.field === 'price')).toBe(true);
    expect(resMissingName.status).toBe(422);
    expect(resMissingName.body.errors.some((e: any) => e.field === 'name')).toBe(true);
  });

  it('POST /api/products administrador crea un producto con sus variantes (201)', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    vi.mocked(prisma.product.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    vi.mocked(prisma.product.create).mockResolvedValueOnce({
      id: 1,
      sku: 'DN-SUD-001',
      name: 'Sudadera Capucha',
      price: 599.9,
      minStock: 3,
      isActive: true,
      variants: [
        { id: 1, productId: 1, size: 'M', color: 'Gris', stock: 8 },
        { id: 2, productId: 1, size: 'G', color: 'Negro', stock: 4 },
      ],
    } as any);

    const res = await request(app)
      .post('/api/products')
      .set('Cookie', adminCookie)
      .send({
        sku: 'DN-SUD-001',
        name: 'Sudadera Capucha',
        price: 599.9,
        minStock: 3,
        variants: [
          { size: 'M', color: 'Gris', stock: 8 },
          { size: 'G', color: 'Negro', stock: 4 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Sudadera Capucha');
    expect(res.body.variants).toHaveLength(2);
  });

  it('POST /api/products rechaza con 409 variantes duplicadas en la misma peticion', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const res = await request(app)
      .post('/api/products')
      .set('Cookie', adminCookie)
      .send({
        sku: 'DN-SUD-002',
        name: 'Sudadera Capucha',
        price: 599.9,
        minStock: 3,
        variants: [
          { size: 'M', color: 'Gris', stock: 8 },
          { size: 'm', color: 'gris', stock: 2 },
        ],
      });

    expect(res.status).toBe(409);
  });

  it('PATCH /api/products/:id actualiza precio y stock registrando auditoria en transaccion (200)', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const existingProduct = {
      id: 1,
      name: 'Sudadera Capucha',
      price: 599.9,
      minStock: 3,
      isActive: true,
      variants: [{ id: 10, productId: 1, size: 'M', color: 'Gris', stock: 8 }],
    };

    vi.mocked(prisma.product.findUnique).mockResolvedValueOnce(existingProduct as any);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
      const fakeTx = {
        priceHistory: { create: vi.fn().mockResolvedValue({}) },
        stockMovement: { create: vi.fn().mockResolvedValue({}) },
        variant: { update: vi.fn().mockResolvedValue({}) },
        product: {
          update: vi.fn().mockResolvedValue({
            ...existingProduct,
            price: 649.9,
            variants: [{ id: 10, productId: 1, size: 'M', color: 'Gris', stock: 15 }],
          }),
        },
      };
      return callback(fakeTx);
    });

    const res = await request(app)
      .patch('/api/products/1')
      .set('Cookie', adminCookie)
      .send({
        price: 649.9,
        variants: [{ size: 'M', color: 'Gris', stock: 15 }],
      });

    expect(res.status).toBe(200);
    expect(res.body.price).toBe(649.9);
    expect(res.body.variants[0].stock).toBe(15);
  });

  it('GET /api/products busca sin distinción de acentos y filtra por brand (200)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);
    vi.mocked(prisma.product.findMany).mockResolvedValueOnce([
      {
        id: 10,
        sku: 'DN-PNT-010',
        name: 'Pantalón Cargo',
        brand: 'DoNaSS',
        category: 'Pantalones',
        department: 'Caballeros',
        price: 550,
        minStock: 2,
        isActive: true,
        supplierId: null,
        variants: [
          {
            id: 21,
            productId: 10,
            size: '32',
            color: 'Marrón',
            stock: 6,
            reservedStock: 1,
            defectiveStock: 0,
          },
        ],
      },
      {
        id: 11,
        sku: 'DN-PLY-011',
        name: 'Playera Básica',
        brand: 'OtraMarca',
        category: 'Playeras',
        department: 'Unisex',
        price: 200,
        minStock: 2,
        isActive: true,
        supplierId: null,
        variants: [
          {
            id: 22,
            productId: 11,
            size: 'M',
            color: 'Negro',
            stock: 4,
            reservedStock: 0,
            defectiveStock: 0,
          },
        ],
      },
    ] as any);

    const res = await request(app)
      .get('/api/products?q=Pantalon&brand=donass&color=marron')
      .set('Cookie', empCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Pantalón Cargo');
    expect(res.body.data[0].variants[0].availableStock).toBe(5);
  });

  it('GET /api/products/catalog rechaza a empleados con 403', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const res = await request(app)
      .get('/api/products/catalog')
      .set('Cookie', empCookie);

    expect(res.status).toBe(403);
  });

  it('GET /api/products/catalog devuelve catalogo paginado con proveedor para administrador (200)', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    vi.mocked(prisma.product.findMany).mockResolvedValueOnce([
      {
        id: 1,
        sku: 'DN-JNS-001',
        name: 'Jeans Slim',
        brand: 'Levis',
        category: 'Pantalones',
        department: 'Caballeros',
        price: 520,
        minStock: 2,
        isActive: true,
        supplierId: 1,
        supplier: { id: 1, name: 'Proveedor Norte', phone: '4491234567', isActive: true },
        variants: [
          {
            id: 10,
            productId: 1,
            size: '32',
            color: 'Azul',
            stock: 0,
            reservedStock: 0,
            defectiveStock: 0,
          },
        ],
      },
    ] as any);
    vi.mocked(prisma.product.count).mockResolvedValueOnce(1);

    const res = await request(app)
      .get('/api/products/catalog?page=1&limit=10&sortBy=price&sortOrder=desc')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].supplier?.name).toBe('Proveedor Norte');
    expect(res.body.items[0].totalStock).toBe(0);
    expect(res.body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it('GET /api/products/:id devuelve detalle para administrador (200) y rechaza empleado (403)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockEmployeeUser as any);

    const forbidden = await request(app)
      .get('/api/products/1')
      .set('Cookie', empCookie);
    expect(forbidden.status).toBe(403);

    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    vi.mocked(prisma.product.findUnique).mockResolvedValueOnce({
      id: 1,
      sku: 'DN-JNS-001',
      name: 'Jeans Slim',
      brand: 'Levis',
      category: 'Pantalones',
      department: 'Caballeros',
      price: 520,
      minStock: 2,
      isActive: true,
      supplierId: 1,
      supplier: { id: 1, name: 'Proveedor Norte', phone: '4491234567', isActive: true },
      variants: [
        {
          id: 10,
          productId: 1,
          size: '32',
          color: 'Azul',
          stock: 5,
          reservedStock: 1,
          defectiveStock: 0,
        },
      ],
    } as any);

    const res = await request(app)
      .get('/api/products/1')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.sku).toBe('DN-JNS-001');
    expect(res.body.variants[0].availableStock).toBe(4);
  });

  it('PATCH /api/products/:id/deactivate y /reactivate rechazan a empleados con 403 (CAS-11)', async () => {
    const empCookie = await getSessionCookie(mockEmployeeUser as any);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(mockEmployeeUser as any)
      .mockResolvedValueOnce(mockEmployeeUser as any);

    const resDeactivate = await request(app)
      .patch('/api/products/1/deactivate')
      .set('Cookie', empCookie)
      .send({ reason: 'sin_surtido' });
    expect(resDeactivate.status).toBe(403);

    const resReactivate = await request(app)
      .patch('/api/products/1/reactivate')
      .set('Cookie', empCookie);
    expect(resReactivate.status).toBe(403);
  });

  it('PATCH /api/products/:id/deactivate rechaza con 422 cuando falta o es invalido el motivo', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(mockAdminUser as any)
      .mockResolvedValueOnce(mockAdminUser as any);

    const resMissing = await request(app)
      .patch('/api/products/1/deactivate')
      .set('Cookie', adminCookie)
      .send({});
    expect(resMissing.status).toBe(422);
    expect(resMissing.body.errors.some((e: any) => e.field === 'reason')).toBe(true);

    const resInvalid = await request(app)
      .patch('/api/products/1/deactivate')
      .set('Cookie', adminCookie)
      .send({ reason: 'invalido' });
    expect(resInvalid.status).toBe(422);
    expect(resInvalid.body.errors.some((e: any) => e.field === 'reason')).toBe(true);
  });

  it('PATCH /api/products/:id/deactivate da de baja un producto activo con motivo valido (200) y rechaza si ya esta inactivo (409)', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(mockAdminUser as any)
      .mockResolvedValueOnce(mockAdminUser as any);

    const activeProduct = {
      id: 1,
      sku: 'DN-JNS-001',
      name: 'Jeans Slim',
      brand: 'Levis',
      category: 'Pantalones',
      department: 'Caballeros',
      price: 520,
      minStock: 2,
      isActive: true,
      deactivationReason: null,
      deactivatedAt: null,
      supplierId: null,
      supplier: null,
      variants: [{ id: 10, productId: 1, size: '32', color: 'Azul', stock: 5, reservedStock: 0, defectiveStock: 0 }],
    };

    vi.mocked(prisma.product.findUnique)
      .mockResolvedValueOnce(activeProduct as any)
      .mockResolvedValueOnce({
        ...activeProduct,
        isActive: false,
        deactivationReason: 'sin_surtido',
        deactivatedAt: new Date(),
      } as any);

    vi.mocked(prisma.product.update).mockResolvedValueOnce({
      ...activeProduct,
      isActive: false,
      deactivationReason: 'sin_surtido',
      deactivatedAt: new Date(),
    } as any);

    const res = await request(app)
      .patch('/api/products/1/deactivate')
      .set('Cookie', adminCookie)
      .send({ reason: 'sin_surtido' });

    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(false);
    expect(res.body.deactivationReason).toBe('sin_surtido');
    expect(res.body.deactivatedAt).toBeTruthy();

    const resConflict = await request(app)
      .patch('/api/products/1/deactivate')
      .set('Cookie', adminCookie)
      .send({ reason: 'baja_demanda' });

    expect(resConflict.status).toBe(409);
  });

  it('PATCH /api/products/:id/reactivate reactiva un producto inactivo (200)', async () => {
    const adminCookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const inactiveProduct = {
      id: 1,
      sku: 'DN-JNS-001',
      name: 'Jeans Slim',
      brand: 'Levis',
      category: 'Pantalones',
      department: 'Caballeros',
      price: 520,
      minStock: 2,
      isActive: false,
      deactivationReason: 'sin_surtido',
      deactivatedAt: new Date(),
      supplierId: null,
      supplier: null,
      variants: [{ id: 10, productId: 1, size: '32', color: 'Azul', stock: 5, reservedStock: 0, defectiveStock: 0 }],
    };

    vi.mocked(prisma.product.findUnique).mockResolvedValueOnce(inactiveProduct as any);
    vi.mocked(prisma.product.update).mockResolvedValueOnce({
      ...inactiveProduct,
      isActive: true,
      deactivationReason: null,
      deactivatedAt: null,
    } as any);

    const res = await request(app)
      .patch('/api/products/1/reactivate')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(true);
    expect(res.body.deactivationReason).toBeNull();
    expect(res.body.deactivatedAt).toBeNull();
  });
});