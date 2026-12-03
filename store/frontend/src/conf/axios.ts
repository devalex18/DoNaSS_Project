import axios from 'axios';

const apiUrl = import.meta.env.VITE_API_URL;
if (!apiUrl) {
  throw new Error('Falta la variable de entorno VITE_API_URL en store/frontend/.env');
}

export const client = axios.create({
  baseURL: apiUrl,
  timeout: 10000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

export interface ApiErrorResult {
  message: string;
  fieldErrors: Record<string, string>;
}

interface ValidationIssue {
  field?: string;
  message?: string;
}

interface BackendErrorPayload {
  message?: string;
  errors?: ValidationIssue[];
}

export function extractApiError(err: unknown): ApiErrorResult {
  if (axios.isAxiosError<BackendErrorPayload>(err)) {
    const data = err.response?.data;
    const fieldErrors: Record<string, string> = {};

    if (Array.isArray(data?.errors)) {
      for (const issue of data.errors) {
        if (issue.field && issue.message && !fieldErrors[issue.field]) {
          fieldErrors[issue.field] = issue.message;
        }
      }
    }

    const firstFieldError = Object.values(fieldErrors)[0];
    const message =
      data?.message ||
      firstFieldError ||
      (err.response ? 'Ocurrio un error al procesar la solicitud' : 'No se pudo conectar con el servidor');

    return { message, fieldErrors };
  }

  return {
    message: 'Ocurrio un error inesperado',
    fieldErrors: {},
  };
}
