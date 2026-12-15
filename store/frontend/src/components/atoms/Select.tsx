import type { SelectHTMLAttributes } from 'react';

export type SelectSize = 'sm' | 'md';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  selectSize?: SelectSize;
  hasError?: boolean;
}

const SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-10 px-3 text-sm',
};

export function Select({
  selectSize = 'md',
  hasError = false,
  className,
  children,
  ...rest
}: SelectProps) {
  return (
    <select
      className={[
        'w-full rounded-lg border bg-surface-card text-ink transition-colors',
        'focus:outline-none focus:ring-2',
        hasError
          ? 'border-danger focus:border-danger focus:ring-danger/20'
          : 'border-border-strong focus:border-brand focus:ring-brand/25',
        'disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted',
        SIZE_CLASSES[selectSize],
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </select>
  );
}