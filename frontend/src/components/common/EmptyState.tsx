import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface Props {
  icon?: LucideIcon;
  title?: string;
  /** What is missing, and what to do about it */
  children: ReactNode;
  action?: ReactNode;
}

/** Stands in for a list or a text that is empty. */
export function EmptyState({ icon: Icon, title, children, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
      {Icon && <Icon className="size-10 opacity-40" />}
      <div className="max-w-sm space-y-1">
        {title && <p className="text-base font-medium text-foreground">{title}</p>}
        <p>{children}</p>
      </div>
      {action}
    </div>
  );
}
