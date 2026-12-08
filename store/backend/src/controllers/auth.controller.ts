import { Request, Response, NextFunction } from 'express';
import {
  authenticateUser,
  changeUserPassword,
  getAuthenticatedUser,
} from '../services/auth.service';
import { serializeUser } from '../serializers/user.serializer';
import { Role, SECURITY, SESSION_COOKIE_OPTIONS } from '../config/constants';
import { bumpSessionVersion, getSessionVersion } from '../middlewares/auth';

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body;
    const user = await authenticateUser(email, password);

    req.session.regenerate((regenErr) => {
      if (regenErr) {
        next(regenErr);
        return;
      }

      req.session.userId = user.id;
      req.session.role = user.role as Role;
      req.session.sessionVersion = getSessionVersion(user.id);

      req.session.save((saveErr) => {
        if (saveErr) {
          next(saveErr);
          return;
        }
        res.status(200).json(serializeUser(user));
      });
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await getAuthenticatedUser(req.user!.id);
    res.status(200).json(serializeUser(user));
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { currentPassword, newPassword } = req.body;
    const updatedUser = await changeUserPassword(req.user!.id, currentPassword, newPassword);
    req.session.sessionVersion = bumpSessionVersion(updatedUser.id);

    res.status(200).json({
      message: 'Contraseña actualizada correctamente',
      user: serializeUser(updatedUser),
    });
  } catch (err) {
    next(err);
  }
}

export function logout(req: Request, res: Response, next: NextFunction): void {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie(SECURITY.SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
    res.status(200).json({ message: 'Sesión cerrada correctamente' });
  });
}
