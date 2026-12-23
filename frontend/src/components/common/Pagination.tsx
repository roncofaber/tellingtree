import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { PageState } from "@/hooks/usePagination";

/** Hidden when there is one page, unless there are extra controls to show next to the page number. */
export function Pagination({ page, totalPages, setPage, children }: PageState & { children?: ReactNode }) {
  if (totalPages <= 1 && !children) return null;
  const button = (label: string, name: string, target: number, disabled: boolean) => (
    <Button variant="outline" size="sm" className="h-7 px-2 text-xs" aria-label={name} disabled={disabled} onClick={() => setPage(target)}>{label}</Button>
  );
  const isFirst = page === 0;
  const isLast = page >= totalPages - 1;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between shrink-0 px-1">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Page {page + 1} of {Math.max(1, totalPages)}</span>
        {children}
      </div>
      <div className="flex gap-1">
        {button("«", "First page", 0, isFirst)}
        {button("‹ Prev", "Previous page", page - 1, isFirst)}
        {button("Next ›", "Next page", page + 1, isLast)}
        {button("»", "Last page", totalPages - 1, isLast)}
      </div>
    </nav>
  );
}
