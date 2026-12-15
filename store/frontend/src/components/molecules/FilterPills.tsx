export interface FilterOption<T extends string> {
  key: T;
  label: string;
}

export interface FilterPillsProps<T extends string> {
  options: Array<FilterOption<T>>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  className,
}: FilterPillsProps<T>) {
  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ''}`}>
      {options.map((option) => {
        const isActive = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            onClick={() => onChange(option.key)}
            aria-pressed={isActive}
            className={`inline-flex h-8 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors ${isActive ? 'bg-ink text-white' : 'border border-border bg-surface-card text-ink hover:bg-brand-soft'}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}