import type { ReactNode } from "react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Props {
  title: ReactNode;
  /** Buttons beside the title */
  action?: ReactNode;
  destructive?: boolean;
  /** For the content */
  className?: string;
  children: ReactNode;
}

export function SectionCard({ title, action, destructive, className, children }: Props) {
  return (
    <Card className={cn(destructive && "border-destructive/40")}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2} className={cn(destructive && "text-destructive")}>{title}</CardTitle>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className={className}>{children}</CardContent>
    </Card>
  );
}
