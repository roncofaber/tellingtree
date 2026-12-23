import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { placeSearchQuery } from "@/lib/queries";
import { type RawLocation, setPlace, toLocationQuery } from "@/lib/rawLocations";
import type { Place } from "@/types/place";

export function GeocodeDialog({
  raw, treeId, onClose,
}: { raw: RawLocation | null; treeId: string; onClose: () => void }) {
  const [query, setQuery]         = useState(() => toLocationQuery(raw?.location ?? ""));
  const [submitted, setSubmitted] = useState(query);

  const search = useQuery(placeSearchQuery(submitted));
  const results = search.data ?? [];
  const searching = search.isFetching;
  const error = (search.isError ? "Search failed." : "")
    || (search.data?.length === 0 ? "No results found. Try a different query." : "");

  const doSearch = () => {
    const q = query.trim();
    if (q.length < 2) return;
    if (q === submitted) search.refetch();
    else setSubmitted(q);
  };

  const linkMut = useTreeMutation(treeId, {
    mutationFn: (place: Place) => setPlace(treeId, raw?.links ?? [], place.id),
    onSuccess: () => onClose(),
  });

  return (
    <Dialog open={!!raw} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Geocode Location</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {/* Original location */}
          <div className="rounded-lg border border-border bg-muted/50 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">Original location</p>
            <p className="text-sm font-semibold">{raw?.location}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Used by {raw?.personIds.length} {raw?.personIds.length === 1 ? "person" : "people"} · {raw?.field === "birth" ? "Birth" : "Death"} location
            </p>
          </div>

          {/* Search */}
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search for a place…"
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); doSearch(); } }}
            />
            <Button onClick={doSearch} disabled={searching || query.trim().length < 2}>
              {searching ? "…" : "Search"}
            </Button>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">{results.length} result{results.length !== 1 ? "s" : ""}</p>
              <div className="space-y-2">
                {results.map(place => (
                  <button
                    key={place.id}
                    className="w-full text-left rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/50 hover:bg-accent transition-colors disabled:opacity-50"
                    disabled={linkMut.isPending}
                    onClick={() => linkMut.mutate(place)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{place.display_name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {place.place_type && ["hamlet", "suburb", "neighbourhood", "quarter", "village", "locality", "isolated_dwelling"].includes(place.place_type) && (
                            <span className="inline-block rounded bg-muted px-1 py-0.5 text-[10px] mr-1.5">{place.place_type}</span>
                          )}
                          {[place.city, place.region, place.country].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      {place.lat !== null && place.lon !== null && (
                        <span className="text-[10px] font-mono text-muted-foreground shrink-0 mt-0.5 tabular-nums">
                          {place.lat.toFixed(4)}, {place.lon.toFixed(4)}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
