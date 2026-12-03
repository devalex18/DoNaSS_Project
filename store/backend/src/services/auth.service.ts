import bcrypt from 'bcrypt';
import { User } from '@prisma/client';
import { findUserByEmail, findUserById, updateUserRecord } from '../models/user.model';
import { httpError } from '../config/httpError';
import { SECURITY } from '../config/constants';

const GENERIC_ERROR = 'Correo o contraseña incorrectos';
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V5P5K1.eH.q0T5Y5G6uH8yK2a';

export async function authenticateUser(email: string, password: string): Promise<User> {
  const user = await findUserByEmail(email);

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw httpError(401, GENERIC_ERROR);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid || !user.isActive) {
    throw httpError(401, GENERIC_ERROR);
  }

  return user;
}

export async function getAuthenticatedUser(userId: number): Promise<User> {
  const user = await findUserById(userId);
  if (!user || !user.isActive) {
    throw httpError(401, 'Sesión inválida o usuario inactivo');
  }
  return user;
}

export async function changeUserPassword(
  userId: number,
  currentPassword: string,
  newPassword: string
): Promise<User> {
  const user = await findUserById(userId);
  if (!user || !user.isActive) {
    throw httpError(401, 'Sesión inválida o usuario inactivo');
  }

  const matchesCurrent = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matchesCurrent) {
    throw httpError(422, 'La contraseña actual es incorrecta');
  }

  const passwordHash = await bcrypt.hash(newPassword, SECURITY.BCRYPT_ROUNDS);
  return updateUserRecord(userId, {
    passwordHash,
    mustChangePassword: false,
  });
}