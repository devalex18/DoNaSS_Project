import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export type AlertVariant = 'error' | 'success' | 'info' | 'warning';

export interface AlertProps {
  variant?: AlertVariant;
  message: string;
  className?: string;
}

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  error: 'border-danger-border bg-danger-soft text-danger',
  success: 'border-success-border bg-success-soft text-success',
  warning: 'border-warning-border bg-warning-soft text-warning',
  info: 'border-info-border bg-info-soft text-info',
};

const VARIANT_ICONS: Record<AlertVariant, ReactNode> = {
  error: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />,
  success: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />,
  warning: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />,
  info: <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />,
};

export function Alert({ variant = 'info', message, className }: AlertProps) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium ${VARIANT_CLASSES[variant]} ${className ?? ''}`}
    >
      {VARIANT_ICONS[variant]}
      <span>{message}</span>
    </div>
  );
}
