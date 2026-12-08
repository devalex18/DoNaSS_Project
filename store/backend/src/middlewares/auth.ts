import { Request, Response, NextFunction } from 'express';
import { SECURITY, SESSION_COOKIE_OPTIONS } from '../config/constants';
import { verifyActiveUserById } from '../services/user.service';

const sessionVersionByUser = new Map<number, number>();

const ALLOWED_PATHS_WHEN_MUST_CHANGE = new Set([
  '/api/auth/me',
  '/api/auth/logout',
  '/api/auth/change-password',
]);

export function getSessionVersion(userId: number): number {
  return sessionVersionByUser.get(userId) ?? 0;
}

export function bumpSessionVersion(userId: number): number {
  const nextVersion = getSessionVersion(userId) + 1;
  sessionVersionByUser.set(userId, nextVersion);
  return nextVersion;
}

export function resetSessionVersions(): void {
  sessionVersionByUser.clear();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.session || !req.session.userId) {
      res.status(401).json({ message: 'No autenticado' });
      return;
    }

    const activeUser = await verifyActiveUserById(req.session.userId);
    if (!activeUser) {
      req.session.destroy(() => {});
      res.clearCookie(SECURITY.SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
      res.status(401).json({ message: 'Sesión inválida o usuario inactivo' });
      return;
    }

    const currentVersion = getSessionVersion(activeUser.id);
    if ((req.session.sessionVersion ?? 0) < currentVersion) {
      req.session.destroy(() => {});
      res.clearCookie(SECURITY.SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
      res.status(401).json({ message: 'Sesión invalidada por cambio de contraseña' });
      return;
    }

    const fullPath = `${req.baseUrl}${req.path}`;
    if (activeUser.mustChangePassword && !ALLOWED_PATHS_WHEN_MUST_CHANGE.has(fullPath)) {
      res.status(403).json({
        message: 'Debes cambiar tu contraseña temporal antes de continuar',
      });
      return;
    }

    req.user = activeUser;
    next();
  } catch (err) {
    next(err);
  }
}
