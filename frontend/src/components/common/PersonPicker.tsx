import { useState, type ReactNode } from "react";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { getFullName, matchesName } from "@/lib/person";
import type { PersonSummary } from "@/types/person";

const MAX_SHOWN = 50;

interface Props {
  persons: readonly PersonSummary[];
  /** The chosen person's id, or null. Leave it out for a search that acts on the chosen person and empties itself. */
  value?: string | null;
  onSelect: (person: PersonSummary | null) => void;
  placeholder?: string;
  icon?: ReactNode;
  className?: string;
  align?: "start" | "end";
  autoFocus?: boolean;
  "aria-label"?: string;
}

export function PersonPicker({ persons, value, onSelect, icon, className, align, ...inputProps }: Props) {
  const isSearch = value === undefined;
  const [search, setSearch] = useState("");

  return (
    <Combobox<PersonSummary>
      items={persons}
      value={persons.find(p => p.id === value) ?? null}
      onValueChange={person => { if (person || !isSearch) onSelect(person); }}
      {...(isSearch && {
        inputValue: search,
        onInputValueChange: (text: string, { reason }: { reason: string }) => setSearch(reason === "item-press" ? "" : text),
      })}
      itemToStringLabel={getFullName}
      isItemEqualToValue={(a, b) => a.id === b.id}
      filter={matchesName}
      limit={MAX_SHOWN}
      autoHighlight
      openOnInputClick={!isSearch}
    >
      <ComboboxInput icon={icon} clearable={!isSearch} className={className} {...inputProps} />
      <ComboboxContent align={align}>
        <ComboboxEmpty>No people found</ComboboxEmpty>
        <ComboboxList>
          {(p: PersonSummary) => (
            <ComboboxItem key={p.id} value={p}>
              <span className="font-medium truncate">{getFullName(p)}</span>
              {p.birth_date && <span className="text-xs text-muted-foreground ml-auto shrink-0">b. {p.birth_date.slice(0, 4)}</span>}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
