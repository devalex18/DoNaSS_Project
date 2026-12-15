import type { InputHTMLAttributes, ReactNode } from 'react';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  containerClassName?: string;
}

export function Radio({
  label,
  containerClassName,
  className,
  ...rest
}: RadioProps) {
  return (
    <label
      className={`inline-flex cursor-pointer items-center gap-2 text-sm text-ink ${containerClassName ?? ''}`}
    >
      <input
        type="radio"
        className={`h-4 w-4 shrink-0 cursor-pointer accent-brand ${className ?? ''}`}
        {...rest}
      />
      <span>{label}</span>
    </label>
  );
}