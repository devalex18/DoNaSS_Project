import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-subtle text-ink-secondary border border-border',
  brand: 'bg-brand-soft text-ink border border-brand-border',
  success: 'bg-success-soft text-success border border-success-border',
  warning: 'bg-warning-soft text-warning border border-warning-border',
  danger: 'bg-danger-soft text-danger border border-danger-border',
  info: 'bg-info-soft text-info border border-info-border',
};

export function Badge({ variant = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${VARIANT_CLASSES[variant]} ${className ?? ''}`}
    >
      {children}
    </span>
  );
}
