import type { ReactNode } from 'react';
import { Spinner } from '../atoms/Spinner';

export interface EmptyStateProps {
  message: string;
  icon?: ReactNode;
  loading?: boolean;
  className?: string;
}

export function EmptyState({
  message,
  icon,
  loading = false,
  className,
}: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 p-8 text-center ${className ?? ''}`}>
      {loading ? (
        <Spinner size="md" label={message} />
      ) : (
        <>
          {icon && <div className="text-ink-muted">{icon}</div>}
          <p className="text-sm text-ink-secondary">{message}</p>
        </>
      )}
    </div>
  );
}