import type { ReactNode } from 'react';

export type PageMaxWidth = 'sm' | 'md' | 'lg';

export interface PageTemplateProps {
  maxWidth?: PageMaxWidth;
  className?: string;
  children: ReactNode;
}

const WIDTH_CLASSES: Record<PageMaxWidth, string> = {
  sm: 'max-w-md',
  md: 'max-w-3xl',
  lg: 'max-w-5xl',
};

export function PageTemplate({
  maxWidth = 'lg',
  className,
  children,
}: PageTemplateProps) {
  return (
    <div className={`mx-auto space-y-5 px-4 py-6 ${WIDTH_CLASSES[maxWidth]} ${className ?? ''}`}>
      {children}
    </div>
  );
}