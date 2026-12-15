import type { ReactNode } from 'react';

export interface SplitFormTemplateProps {
  sidebar: ReactNode;
  main: ReactNode;
  className?: string;
}

export function SplitFormTemplate({ sidebar, main, className }: SplitFormTemplateProps) {
  return (
    <div className={`grid grid-cols-1 items-start gap-6 lg:grid-cols-3 ${className ?? ''}`}>
      <div>{sidebar}</div>
      <div className="space-y-4 lg:col-span-2">{main}</div>
    </div>
  );
}