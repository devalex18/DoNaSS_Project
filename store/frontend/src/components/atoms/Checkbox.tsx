import type { InputHTMLAttributes, ReactNode } from 'react';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  containerClassName?: string;
}

export function Checkbox({
  label,
  containerClassName,
  className,
  ...rest
}: CheckboxProps) {
  return (
    <label
      className={`inline-flex cursor-pointer items-center gap-2 text-sm text-ink ${containerClassName ?? ''}`}
    >
      <input
        type="checkbox"
        className={`h-4 w-4 shrink-0 cursor-pointer rounded accent-brand ${className ?? ''}`}
        {...rest}
      />
      <span>{label}</span>
    </label>
  );
}