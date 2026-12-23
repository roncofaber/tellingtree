import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BookOpen, Search, Users } from "lucide-react";
import type { SearchResult } from "@/api/trees";
import { Autocomplete, AutocompleteItem, ComboboxContent, ComboboxInput, ComboboxList } from "@/components/ui/combobox";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { EMPTY_LIST } from "@/lib/constants";
import { treeSearchQuery } from "@/lib/queries";
import type { Tree } from "@/types/tree";

interface Props {
  tree: Tree;
  placeholder: string;
  className?: string;
  autoFocus?: boolean;
  onClose?: () => void;
}

/** Finds people and stories in a tree and opens the chosen one. */
export function TreeSearch({ tree, placeholder, className, autoFocus, onClose }: Props) {
  const [text, setText] = useState("");
  const query = useDebouncedValue(text.trim(), 300);
  const { data = EMPTY_LIST } = useQuery({ ...treeSearchQuery(tree, query), placeholderData: keepPreviousData });

  return (
    <Autocomplete<SearchResult>
      mode="none"
      items={text.trim().length >= 2 && query.length >= 2 ? data : EMPTY_LIST}
      itemToStringValue={result => result.label}
      value={text}
      onValueChange={(next, { reason }) => setText(reason === "item-press" ? "" : next)}
      autoHighlight
    >
      <ComboboxInput
        icon={<Search className="h-4 w-4 text-muted-foreground" />}
        placeholder={placeholder}
        aria-label="Search people and stories"
        clearable
        autoFocus={autoFocus}
        className={className}
        onKeyDown={e => { if (e.key === "Escape") { setText(""); onClose?.(); } }}
      />
      <ComboboxContent align="end" className="min-w-64 data-empty:hidden">
        <ComboboxList>
          {(r: SearchResult) => (
            <AutocompleteItem
              key={r.id}
              value={r}
              className="py-2"
              render={<Link to={`/trees/${tree.slug}/${r.type === "person" ? "people" : "stories"}/${r.id}`} />}
              onClick={onClose}
            >
              {r.type === "person"
                ? <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                : <BookOpen className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
              <span className="font-medium truncate">{r.label}</span>
              {r.detail && <span className="text-xs text-muted-foreground ml-auto shrink-0">{r.detail}</span>}
            </AutocompleteItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Autocomplete>
  );
}
