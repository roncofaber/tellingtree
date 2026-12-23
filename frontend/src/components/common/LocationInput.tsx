import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Autocomplete, AutocompleteItem, ComboboxContent, ComboboxInput, ComboboxList } from "@/components/ui/combobox";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { EMPTY_LIST } from "@/lib/constants";
import { placeSearchQuery } from "@/lib/queries";
import type { Place } from "@/types/place";

interface Props {
  value: string;
  onChange: (value: string, placeId: string | null) => void;
  placeholder?: string;
  className?: string;
}

export function LocationInput({ value, onChange, placeholder = "City, region, country…", className }: Props) {
  // Only typed text is looked up, not a saved location or a chosen suggestion
  const [typed, setTyped] = useState("");
  const query = useDebouncedValue(typed, 400);
  const active = typed === query && query.trim().length >= 3;
  const { data: places = EMPTY_LIST, isFetching } = useQuery(placeSearchQuery(active ? query.trim() : ""));

  return (
    <Autocomplete<Place>
      mode="none"
      items={active ? places : EMPTY_LIST}
      itemToStringValue={place => place.display_name}
      value={value}
      onValueChange={(text, { reason }) => {
        if (reason === "item-press") return;
        onChange(text, null);
        setTyped(text);
      }}
    >
      <ComboboxInput placeholder={placeholder} className={className}>
        {isFetching && <span className="text-xs text-muted-foreground">…</span>}
      </ComboboxInput>
      <ComboboxContent className="data-empty:hidden">
        <ComboboxList>
          {(place: Place) => {
            const [primary, ...rest] = place.display_name.split(", ");
            return (
              <AutocompleteItem
                key={place.id}
                value={place}
                className="block py-2"
                onClick={() => { onChange(place.display_name, place.id); setTyped(""); }}
              >
                <span className="font-medium">{primary}</span>
                {rest.length > 0 && <span className="text-muted-foreground ml-1 text-xs">{rest.join(", ")}</span>}
              </AutocompleteItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Autocomplete>
  );
}
