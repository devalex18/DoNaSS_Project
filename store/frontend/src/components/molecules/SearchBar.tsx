import type { FormEvent, ReactNode } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Card } from './Card';

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onReset?: () => void;
  placeholder?: string;
  submitLabel?: string;
  resetLabel?: string;
  loading?: boolean;
  maxLength?: number;
  extraControls?: ReactNode;
  className?: string;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  onReset,
  placeholder = 'Buscar...',
  submitLabel = 'Buscar',
  resetLabel = 'Limpiar',
  loading = false,
  maxLength = 100,
  extraControls,
  className,
}: SearchBarProps) {
  return (
    <Card padding="md" className={className}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            className="pl-9"
          />
        </div>

        {extraControls}

        <div className="flex gap-2">
          <Button type="submit" loading={loading}>
            {loading ? 'Buscando...' : submitLabel}
          </Button>
          {onReset && (
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={onReset}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {resetLabel}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}