import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '../atoms/Button';
import { Card } from './Card';

export interface ActionPanelProps {
  title: string;
  subtitle?: string;
  variant?: 'brand' | 'danger';
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
  children: ReactNode;
}

export function ActionPanel({
  title,
  subtitle,
  variant = 'brand',
  onClose,
  closeLabel = 'Cerrar',
  className,
  children,
}: ActionPanelProps) {
  return (
    <Card
      variant={variant === 'danger' ? 'danger' : 'highlighted'}
      padding="md"
      className={`space-y-3 ${variant === 'brand' ? 'bg-brand-soft/40' : ''} ${className ?? ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>}
        </div>

        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={closeLabel}
            leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {closeLabel}
          </Button>
        )}
      </div>

      {children}
    </Card>
  );
}
