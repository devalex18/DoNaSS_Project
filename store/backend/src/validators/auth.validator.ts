import { z } from 'zod';

export const loginSchema = z
  .object({
    email: z
      .string({ required_error: 'El correo es obligatorio' })
      .trim()
      .email('Escribe un correo válido')
      .max(120, 'Máximo 120 caracteres'),
    password: z
      .string({ required_error: 'La contraseña es obligatoria' })
      .min(1, 'La contraseña es obligatoria')
      .max(72, 'Máximo 72 caracteres'),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'La contraseña actual es obligatoria' })
      .min(1, 'La contraseña actual es obligatoria')
      .max(72, 'Máximo 72 caracteres'),
    newPassword: z
      .string({ required_error: 'La nueva contraseña es obligatoria' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(72, 'Máximo 72 caracteres')
      .regex(/[A-Za-z]/, 'Debe incluir al menos una letra')
      .regex(/\d/, 'Debe incluir al menos un número'),
    confirmPassword: z
      .string({ required_error: 'Confirma tu nueva contraseña' })
      .min(1, 'Confirma tu nueva contraseña')
      .max(72, 'Máximo 72 caracteres'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Las contraseñas no coinciden',
      });
    }
    if (data.newPassword === data.currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'La nueva contraseña debe ser distinta a la actual',
      });
    }
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;