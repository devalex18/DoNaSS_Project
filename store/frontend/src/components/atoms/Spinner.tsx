import { Loader2 } from 'lucide-react';

export type SpinnerSize = 'sm' | 'md' | 'lg';

export interface SpinnerProps {
  size?: SpinnerSize;
  label?: string;
  className?: string;
}

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

export function Spinner({ size = 'md', label, className }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center justify-center gap-2 text-sm text-ink-secondary ${className ?? ''}`}
    >
      <Loader2 className={`animate-spin text-brand-active ${SIZE_CLASSES[size]}`} aria-hidden="true" />
      {label ? <span>{label}</span> : <span className="sr-only">Cargando...</span>}
    </div>
  );
}