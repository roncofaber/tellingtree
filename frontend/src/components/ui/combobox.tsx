import type { ReactNode } from "react"
import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete"
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** Picks one of the items. Autocomplete takes any text and only suggests items. Both use the parts below. */
const Combobox = ComboboxPrimitive.Root
const Autocomplete = AutocompletePrimitive.Root

function ComboboxInput({
  className,
  icon,
  clearable = false,
  children,
  ...props
}: ComboboxPrimitive.Input.Props & {
  className?: string
  icon?: ReactNode
  clearable?: boolean
}) {
  return (
    <ComboboxPrimitive.InputGroup
      data-slot="combobox-input-group"
      className={cn(
        "flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border border-input bg-transparent px-2.5 text-base transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-disabled:opacity-50 md:text-sm dark:bg-input/30 [&_svg]:shrink-0",
        className
      )}
    >
      {icon}
      <ComboboxPrimitive.Input
        data-slot="combobox-input"
        className="w-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        {...props}
      />
      {clearable && (
        <ComboboxPrimitive.Clear
          aria-label="Clear"
          className="text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-3.5" />
        </ComboboxPrimitive.Clear>
      )}
      {children}
    </ComboboxPrimitive.InputGroup>
  )
}

function ComboboxContent({
  className,
  align = "start",
  children,
}: Pick<ComboboxPrimitive.Positioner.Props, "align"> & {
  className?: string
  children: ReactNode
}) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner align={align} sideOffset={4} className="isolate z-50">
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            "w-(--anchor-width) min-w-56 max-w-(--available-width) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg",
            className
          )}
        >
          {children}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      className={cn("max-h-[min(15rem,var(--available-height))] overflow-y-auto overscroll-contain", className)}
      {...props}
    />
  )
}

const comboboxItemClass =
  "flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-sm outline-none select-none data-highlighted:bg-muted data-selected:bg-primary/10 data-selected:text-primary"

function ComboboxItem({ className, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(comboboxItemClass, className)}
      {...props}
    />
  )
}

function AutocompleteItem({ className, ...props }: AutocompletePrimitive.Item.Props) {
  return (
    <AutocompletePrimitive.Item
      data-slot="autocomplete-item"
      className={cn(comboboxItemClass, className)}
      {...props}
    />
  )
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn("py-3 text-center text-xs text-muted-foreground empty:hidden", className)}
      {...props}
    />
  )
}

export {
  Autocomplete,
  AutocompleteItem,
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
}
