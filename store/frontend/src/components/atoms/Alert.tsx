interface AlertProps {
  variant?: 'error' | 'success' | 'info';
  message: string;
}

const VARIANT_CLASSES: Record<NonNullable<AlertProps['variant']>, string> = {
  error: 'border-red-300 bg-red-50 text-red-800',
  success: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  info: 'border-stone-300 bg-stone-100 text-stone-800',
};

export function Alert({ variant = 'info', message }: AlertProps) {
  return (
    <div
      role="alert"
      className={`rounded-md border px-3.5 py-2.5 text-sm font-medium ${VARIANT_CLASSES[variant]}`}
    >
      {message}
    </div>
  );
}
