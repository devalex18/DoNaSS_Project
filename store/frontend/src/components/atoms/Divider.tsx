export interface DividerProps {
  variant?: 'solid' | 'dashed';
  className?: string;
}

export function Divider({ variant = 'solid', className }: DividerProps) {
  return (
    <hr
      className={`border-0 border-t ${
        variant === 'dashed' ? 'border-dashed border-border-strong' : 'border-border'
      } ${className ?? ''}`}
    />
  );
}