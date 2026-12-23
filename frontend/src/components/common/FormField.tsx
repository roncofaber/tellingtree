import type { ReactNode } from "react";
import { Field } from "@base-ui/react/field";
import { Fieldset } from "@base-ui/react/fieldset";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props {
  label: ReactNode;
  small?: boolean;
  className?: string;
  children: ReactNode;
}

/** One control with its label. The control must be a component from `ui/`, which links itself to the label. */
export function FormField({ label, small, className, children }: Props) {
  return (
    <Field.Root className={cn(small ? "space-y-1" : "space-y-2", className)}>
      <Field.Label render={<Label className={small ? "text-xs" : undefined} />}>{label}</Field.Label>
      {children}
    </Field.Root>
  );
}

/** Several controls under one label, such as the parts of a date. */
export function FormGroup({ label, small, className, children }: Props) {
  return (
    <Fieldset.Root className={cn("min-w-0", small ? "space-y-1" : "space-y-2", className)}>
      <Fieldset.Legend className={cn("leading-none font-medium select-none", small ? "text-xs" : "text-sm")}>{label}</Fieldset.Legend>
      {children}
    </Fieldset.Root>
  );
}
