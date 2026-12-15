import type { ReactNode } from 'react';

export type CardVariant = 'default' | 'highlighted' | 'danger' | 'subtle';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps {
  variant?: CardVariant;
  padding?: CardPadding;
  printable?: boolean;
  className?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'border-border bg-surface-card',
  highlighted: 'border-brand-border bg-surface-card',
  danger: 'border-danger-border bg-danger-soft/50',
  subtle: 'border-border bg-surface-subtle',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

export function Card({
  variant = 'default',
  padding = 'md',
  printable = false,
  className,
  children,
}: CardProps) {
  return (
    <div
      className={[
        'rounded-xl border shadow-xs',
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        printable ? 'print:border-none print:p-0 print:shadow-none' : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}