import type { LabelHTMLAttributes } from 'react';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export function Label({
  required = false,
  className,
  children,
  ...rest
}: LabelProps) {
  return (
    <label
      className={`mb-1 block text-xs font-semibold text-ink ${className ?? ''}`}
      {...rest}
    >
      {children}
      {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
    </label>
  );
}