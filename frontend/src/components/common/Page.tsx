import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A page that scrolls: "wide" for lists, "narrow" for reading and forms. */
export function Page({ width, children }: { width: "wide" | "narrow"; children: ReactNode }) {
  return (
    <div className="h-full overflow-auto">
      <div className={cn("mx-auto w-full space-y-4", width === "wide" ? "max-w-6xl" : "max-w-3xl")}>{children}</div>
    </div>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-bold leading-tight min-w-0">{children}</h1>;
}
