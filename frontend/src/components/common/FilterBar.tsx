import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Filters share rows of two on a phone. */
export const FILTER_WIDTH = "flex-1 basis-[calc(50%-0.25rem)] sm:flex-none sm:basis-auto sm:w-40";

interface FilterBarProps {
  search: string;
  onSearch: (text: string) => void;
  placeholder: string;
  /** How many items are shown, such as "14 / 20 people" */
  count: ReactNode;
  action?: ReactNode;
  /** `FilterSelect`s and other filters */
  children?: ReactNode;
}

/** Search, filters and main action above a list. */
export function FilterBar({ search, onSearch, placeholder, count, action, children }: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      <Input
        type="search" aria-label={placeholder} placeholder={placeholder} className="w-full sm:w-48"
        value={search} onChange={e => onSearch(e.target.value)}
      />
      {children}
      <div className="flex items-center justify-between gap-2 w-full sm:w-auto sm:flex-1">
        <span className="text-xs text-muted-foreground whitespace-nowrap">{count}</span>
        {action}
      </div>
    </div>
  );
}

interface FilterSelectProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode }[];
}

export function FilterSelect<T extends string>({ label, value, onChange, options }: FilterSelectProps<T>) {
  return (
    <Select items={options} value={value} onValueChange={v => { if (v !== null) onChange(v); }}>
      <SelectTrigger aria-label={label} className={FILTER_WIDTH}><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

interface FilterChipProps {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** A filter that is on or off. */
export function FilterChip({ active, onClick, children }: FilterChipProps) {
  return (
    <Button variant={active ? "default" : "outline"} size="sm" aria-pressed={active} onClick={onClick}>{children}</Button>
  );
}
