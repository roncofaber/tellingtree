import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const FROM = {
  sm: { column: "hidden sm:table-column", cell: "hidden sm:table-cell" },
  md: { column: "hidden md:table-column", cell: "hidden md:table-cell" },
  lg: { column: "hidden lg:table-column", cell: "hidden lg:table-cell" },
};

export interface Column<T> {
  header: string;
  /** Tailwind width class, such as "w-[25%]" */
  width: string;
  /** Smallest screen that shows the column */
  from?: keyof typeof FROM;
  className?: string;
  cell: (item: T) => ReactNode;
}

interface Props<T> {
  columns: Column<T>[];
  items: T[];
  rowKey: (item: T) => string;
  emptyMessage: string;
}

/** Table that fills the space left on the page. Rows scroll under a fixed header. */
export function ScrollTable<T>({ columns, items, rowKey, emptyMessage }: Props<T>) {
  const colgroup = (
    <colgroup>
      {columns.map(c => <col key={c.header} className={cn(c.from && FROM[c.from].column, c.width)} />)}
    </colgroup>
  );
  return (
    <div className="border rounded-lg flex flex-col min-h-0 flex-1">
      <Table className="table-fixed">
        {colgroup}
        <TableHeader className="bg-muted/50">
          <TableRow>
            {columns.map(c => <TableHead key={c.header} className={c.from && FROM[c.from].cell}>{c.header}</TableHead>)}
          </TableRow>
        </TableHeader>
      </Table>
      <div className="overflow-auto flex-1 min-h-0">
        <Table className="table-fixed">
          {colgroup}
          <TableBody>
            {items.map(item => (
              <TableRow key={rowKey(item)}>
                {columns.map(c => <TableCell key={c.header} className={cn(c.from && FROM[c.from].cell, c.className)}>{c.cell(item)}</TableCell>)}
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center text-muted-foreground py-8">{emptyMessage}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
