import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../atoms/Badge';

export interface MenuTileProps {
  title: string;
  description: string;
  to?: string;
  icon?: ReactNode;
  disabled?: boolean;
  badgeText?: string;
}

export function MenuTile({
  title,
  description,
  to,
  icon,
  disabled = false,
  badgeText = 'Próximamente',
}: MenuTileProps) {
  if (disabled || !to) {
    return (
      <div
        aria-disabled="true"
        className="flex cursor-not-allowed flex-col items-center justify-center rounded-xl border border-border bg-surface-subtle px-5 py-6 text-center opacity-70"
      >
        {icon && (
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-border text-ink-secondary">
            {icon}
          </div>
        )}
        <h2 className="text-base font-semibold text-ink-secondary">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
        <Badge variant="neutral" className="mt-3">
          {badgeText}
        </Badge>
      </div>
    );
  }

  return (
    <Link
      to={to}
      className="group flex flex-col items-center justify-center rounded-xl border border-brand-border bg-surface-card px-5 py-6 text-center no-underline shadow-xs transition-colors hover:border-brand hover:bg-brand-soft"
    >
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-ink transition-colors group-hover:bg-brand">
          {icon}
        </div>
      )}
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-ink-secondary">{description}</p>
    </Link>
  );
}