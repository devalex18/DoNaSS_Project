import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import app from '../src/app';
import prisma from '../src/config/db';
import { ROLES } from '../src/config/constants';
import { resetSessionVersions } from '../src/middlewares/auth';
import { TEST_ENV, mockAdminUser, getSessionCookie } from './helpers/testHelper';

describe('Autenticación (/api/auth)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSessionVersions();
  });

  it('POST /api/auth/login inicia sesión con credenciales validas (200), devuelve cookie y oculta passwordHash', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: TEST_ENV.adminEmail,
        password: TEST_ENV.adminPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.email).toBe(TEST_ENV.adminEmail);
    expect(res.body.role).toBe(ROLES.ADMIN);
    expect(res.body.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('POST /api/auth/login rechaza con 401 y mensaje generico cuando el correo no existe o la contraseña falla', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

    const resNoUser = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'noexiste@donass.local',
        password: TEST_ENV.adminPassword,
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const resWrongPass = await request(app)
      .post('/api/auth/login')
      .send({
        email: TEST_ENV.adminEmail,
        password: 'Organista666',
      });

    expect(resNoUser.status).toBe(401);
    expect(resWrongPass.status).toBe(401);
    expect(resNoUser.body.message).toBe('Correo o contraseña incorrectos');
    expect(resWrongPass.body.message).toBe(resNoUser.body.message);
  });

  it('POST /api/auth/login rechaza con 401 a un usuario dado de baja', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      ...mockAdminUser,
      isActive: false,
    } as any);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: TEST_ENV.adminEmail,
        password: TEST_ENV.adminPassword,
      });

    expect(res.status).toBe(401);
  });

  it('POST /api/auth/login rechaza con 422 entradas con formato de correo invalido o campos vacios', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'correo-invalido',
        password: '',
      });

    expect(res.status).toBe(422);
    expect(res.body.errors.some((e: any) => e.field === 'email')).toBe(true);
  });

  it('GET /api/auth/me devuelve el usuario autenticado (200) y rechaza sin sesión (401)', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const cookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(mockAdminUser as any)
      .mockResolvedValueOnce(mockAdminUser as any);

    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(TEST_ENV.adminEmail);
    expect(res.body.role).toBe(ROLES.ADMIN);
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('POST /api/auth/logout destruye la sesión activa y limpia la cookie (200)', async () => {
    const cookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Sesión cerrada correctamente');
  });

  it('requireAuth rechaza con 401 si el usuario de la sesión está inactivo o no existe', async () => {
    const cookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      ...mockAdminUser,
      isActive: false,
    } as any);

    const res = await request(app)
      .get('/api/users')
      .set('Cookie', cookie);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Sesión inválida o usuario inactivo');
  });

  it('requireAuth pasa el error al errorHandler (500) si falla la consulta de usuario', async () => {
    const cookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique).mockRejectedValueOnce(new Error('DB connection error'));

    const res = await request(app)
      .get('/api/users')
      .set('Cookie', cookie);

    expect(res.status).toBe(500);
  });

  it('CAS-55: bloquea con 403 otras rutas mientras mustChangePassword sea true y permite /api/auth/me y /logout', async () => {
    const tempUser = { ...mockAdminUser, mustChangePassword: true };
    const cookie = await getSessionCookie(tempUser);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(tempUser as any);
    const blockedRes = await request(app)
      .get('/api/users')
      .set('Cookie', cookie);

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.message).toBe('Debes cambiar tu contraseña temporal antes de continuar');

    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(tempUser as any)
      .mockResolvedValueOnce(tempUser as any);
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookie);

    expect(meRes.status).toBe(200);
    expect(meRes.body.mustChangePassword).toBe(true);
  });

  it('CAS-56: PATCH /api/auth/change-password rechaza con 422 si la contraseña actual es incorrecta', async () => {
    const cookie = await getSessionCookie(mockAdminUser);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(mockAdminUser as any)
      .mockResolvedValueOnce(mockAdminUser as any);

    const res = await request(app)
      .patch('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({
        currentPassword: 'Incorrecta999',
        newPassword: 'NuevaClave123',
        confirmPassword: 'NuevaClave123',
      });

    expect(res.status).toBe(422);
    expect(res.body.message).toBe('La contraseña actual es incorrecta');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('CAS-57: PATCH /api/auth/change-password rechaza con 422 contraseña débil, distinta confirmación o igual a la actual', async () => {
    const cookie = await getSessionCookie(mockAdminUser);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const weakRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({
        currentPassword: TEST_ENV.adminPassword,
        newPassword: 'abc123',
        confirmPassword: 'abc123',
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const mismatchRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({
        currentPassword: TEST_ENV.adminPassword,
        newPassword: 'NuevaClave123',
        confirmPassword: 'OtraClave456',
      });

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const sameRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({
        currentPassword: TEST_ENV.adminPassword,
        newPassword: TEST_ENV.adminPassword,
        confirmPassword: TEST_ENV.adminPassword,
      });

    expect(weakRes.status).toBe(422);
    expect(mismatchRes.status).toBe(422);
    expect(sameRes.status).toBe(422);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('PATCH /api/auth/change-password actualiza hash, limpia mustChangePassword e invalida otras sesiones abiertas (200)', async () => {
    const tempUser = { ...mockAdminUser, mustChangePassword: true };
    const cookieA = await getSessionCookie(tempUser);
    const cookieB = await getSessionCookie(tempUser);

    const updatedUser = { ...tempUser, mustChangePassword: false };
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(tempUser as any)
      .mockResolvedValueOnce(tempUser as any);
    vi.mocked(prisma.user.update).mockResolvedValueOnce(updatedUser as any);

    const changeRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Cookie', cookieA)
      .send({
        currentPassword: TEST_ENV.adminPassword,
        newPassword: 'NuevaClave123',
        confirmPassword: 'NuevaClave123',
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.user.mustChangePassword).toBe(false);
    expect(changeRes.body.user.passwordHash).toBeUndefined();
    expect(prisma.user.update).toHaveBeenCalledTimes(1);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(updatedUser as any);
    vi.mocked(prisma.user.findMany).mockResolvedValueOnce([]);
    const sessionARes = await request(app)
      .get('/api/users')
      .set('Cookie', cookieA);
    expect(sessionARes.status).toBe(200);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(updatedUser as any);
    const sessionBRes = await request(app)
      .get('/api/users')
      .set('Cookie', cookieB);
    expect(sessionBRes.status).toBe(401);
  });

  it('GET /api/auth/me sin sesión no emite cookie Set-Cookie antes de iniciar sesión', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('POST /api/auth/login regenera el ID de sesión para prevenir Session Fixation', async () => {
    const firstCookie = await getSessionCookie(mockAdminUser);
    const oldSid = firstCookie[0]?.split(';')[0];

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockAdminUser as any);
    const secondLogin = await request(app)
      .post('/api/auth/login')
      .set('Cookie', firstCookie)
      .send({
        email: TEST_ENV.adminEmail,
        password: TEST_ENV.adminPassword,
      });

    expect(secondLogin.status).toBe(200);
    const newCookies = secondLogin.headers['set-cookie'];
    expect(newCookies).toBeDefined();
    const newSid = (Array.isArray(newCookies) ? newCookies[0] : newCookies)?.split(';')[0];
    expect(newSid).toBeDefined();
    expect(newSid).not.toBe(oldSid);
  });
});