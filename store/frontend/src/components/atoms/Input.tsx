import type { InputHTMLAttributes } from 'react';

export type InputSize = 'sm' | 'md';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  inputSize?: InputSize;
  hasError?: boolean;
}

const SIZE_CLASSES: Record<InputSize, string> = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-10 px-3 text-sm',
};

export function Input({
  inputSize = 'md',
  hasError = false,
  className,
  ...rest
}: InputProps) {
  return (
    <input
      className={[
        'w-full rounded-lg border bg-surface-card text-ink transition-colors',
        'placeholder:text-ink-muted',
        'focus:outline-none focus:ring-2',
        hasError
          ? 'border-danger focus:border-danger focus:ring-danger/20'
          : 'border-border-strong focus:border-brand focus:ring-brand/25',
        'disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted',
        SIZE_CLASSES[inputSize],
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  );
}