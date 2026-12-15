import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '../atoms/Button';
import { Divider } from '../atoms/Divider';
import { Card } from '../molecules/Card';

export interface TicketCardProps {
  title?: string;
  subtitle?: string;
  folio?: string;
  centeredHeader?: boolean;
  onClose?: () => void;
  closeLabel?: string;
  policy?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function TicketCard({
  title = 'DON NACHO',
  subtitle,
  folio,
  centeredHeader = false,
  onClose,
  closeLabel = 'Cerrar',
  policy,
  actions,
  children,
  className,
}: TicketCardProps) {
  return (
    <Card variant="highlighted" padding="lg" printable className={`space-y-4 ${className ?? ''}`}>
      <div
        className={`flex flex-wrap items-start gap-2 ${
          centeredHeader ? 'flex-col items-center text-center' : 'justify-between'
        }`}
      >
        <div>
          <h2 className="font-brand text-xl tracking-wider text-ink uppercase">{title}</h2>
          {subtitle && (
            <p className="font-brand mt-0.5 text-xs tracking-widest text-ink-muted uppercase">
              {subtitle}
            </p>
          )}
          {folio && <p className="mt-1.5 font-mono text-xs font-semibold text-ink">{folio}</p>}
        </div>

        {onClose && !centeredHeader && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="print:hidden"
            leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {closeLabel}
          </Button>
        )}
      </div>

      <Divider variant="dashed" />

      {children}

      {policy && (
        <>
          <Divider variant="dashed" />
          <p className="text-center text-xs leading-relaxed text-ink-secondary">{policy}</p>
        </>
      )}

      {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
    </Card>
  );
}