import type { ReactNode } from 'react';

export interface AuthTemplateProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

export function AuthTemplate({
  title = 'DON NACHO',
  subtitle = 'Novedades',
  children,
}: AuthTemplateProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-8">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border border-border bg-surface-card shadow-sm">
        <div className="bg-brand px-6 py-5 text-center">
          <h1 className="font-brand text-2xl tracking-wider text-ink uppercase">{title}</h1>
          {subtitle && (
            <p className="font-brand mt-1 text-xs tracking-widest text-ink/85 uppercase">
              {subtitle}
            </p>
          )}
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}