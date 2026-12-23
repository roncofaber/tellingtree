import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { batchGeocode, type BatchGeocodeEvent } from "@/api/places";
import { GeocodeDialog } from "@/components/places/GeocodeDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { EMPTY_LIST } from "@/lib/constants";
import { personsQuery, treePlacesQuery } from "@/lib/queries";
import { queryKeys } from "@/lib/queryKeys";
import { type PersonFieldLink, type RawLocation, setPlace } from "@/lib/rawLocations";

interface RawLocationEntry extends RawLocation {
  geocodedPlace: string | null;
  placeId: string | null;
  fields: Set<"birth" | "death">;
}

export function RawLocationsTab({ treeId }: { treeId: string }) {
  const queryClient = useQueryClient();
  const [geocoding, setGeocoding] = useState<RawLocation | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchGeocodeEvent | null>(null);
  const [filter, setFilter] = useState<"all" | "unlinked" | "linked">("all");
  const [search, setSearch] = useState("");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));

  const { data: places = EMPTY_LIST } = useQuery(treePlacesQuery(treeId));

  const placeNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of places) m.set(p.id, p.display_name);
    return m;
  }, [places]);

  const allLocations = useMemo((): RawLocationEntry[] => {
    const map = new Map<string, RawLocationEntry>();
    for (const p of persons) {
      for (const f of ["birth", "death"] as const) {
        const loc = f === "birth" ? p.birth_location : p.death_location;
        const pid = f === "birth" ? p.birth_place_id : p.death_place_id;
        if (!loc) continue;
        const existing = map.get(loc);
        if (existing) {
          if (!existing.personIds.includes(p.id)) existing.personIds.push(p.id);
          existing.links.push({ personId: p.id, field: f });
          existing.fields.add(f);
          if (!existing.placeId && pid) {
            existing.placeId = pid;
            existing.geocodedPlace = placeNameMap.get(pid) ?? "Unknown place";
          }
        } else {
          map.set(loc, {
            location: loc, personIds: [p.id], field: f,
            links: [{ personId: p.id, field: f }],
            geocodedPlace: pid ? (placeNameMap.get(pid) ?? "Unknown place") : null,
            placeId: pid, fields: new Set([f]),
          });
        }
      }
    }
    return [...map.values()];
  }, [persons, placeNameMap]);

  const filtered = useMemo(() => {
    let items = allLocations;
    if (filter === "unlinked") items = items.filter(l => !l.placeId);
    if (filter === "linked") items = items.filter(l => !!l.placeId);
    const q = search.trim().toLowerCase();
    if (q) items = items.filter(l => l.location.toLowerCase().includes(q) || (l.geocodedPlace ?? "").toLowerCase().includes(q));
    return items.sort((a, b) => a.location.localeCompare(b.location));
  }, [allLocations, filter, search]);

  const unlinkedCount = allLocations.filter(l => !l.placeId).length;

  const unlinkMut = useTreeMutation(treeId, {
    mutationFn: (links: PersonFieldLink[]) => setPlace(treeId, links, null),
    successMessage: "Place link removed",
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.tree.all(treeId) });

  const batchMut = useTreeMutation(treeId, {
    mutationFn: async () => {
      setBatchProgress(null);
      let lastRefresh = 0;
      await batchGeocode(treeId, (event) => {
        setBatchProgress(event);
        const now = Date.now();
        if (event.status === "linked" && now - lastRefresh > 3000) {
          lastRefresh = now;
          refresh();
        }
      });
    },
  });

  if (!allLocations.length && !batchMut.isPending) return <p className="text-sm text-muted-foreground py-6 text-center">No raw locations found.</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center flex-1 min-w-0">
          <Input placeholder="Filter locations…" value={search} onChange={e => setSearch(e.target.value)} className="h-8 w-full sm:w-48" />
          {(["all", "unlinked", "linked"] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${
                filter === f
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              {f === "all" ? `All (${allLocations.length})` : f === "unlinked" ? `Unlinked (${unlinkedCount})` : `Linked (${allLocations.length - unlinkedCount})`}
            </button>
          ))}
          <span className="text-xs text-muted-foreground whitespace-nowrap">{filtered.length} shown</span>
        </div>
        <Button size="sm" variant="outline" disabled={batchMut.isPending || unlinkedCount === 0} onClick={() => batchMut.mutate()}>
          {batchMut.isPending ? "Geocoding…" : `Geocode All (${unlinkedCount})`}
        </Button>
      </div>
      {batchMut.isPending && batchProgress && (
        <div className="space-y-1.5 rounded-lg border p-3">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">
              {batchProgress.phase === "done"
                ? `Done — ${batchProgress.linked} linked, ${batchProgress.failed} failed`
                : `${batchProgress.current} / ${batchProgress.total} — ${batchProgress.location}`}
            </span>
            {batchProgress.status === "linked" && <span className="text-green-600">Linked</span>}
            {batchProgress.status === "no_match" && <span className="text-amber-600">No match</span>}
            {batchProgress.status === "error" && <span className="text-destructive">Error</span>}
          </div>
          {batchProgress.total && batchProgress.current !== undefined && (
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${Math.round((batchProgress.current / batchProgress.total) * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      <div className="border rounded-lg">
      <Table className="table-fixed w-full">
        <TableHeader className="bg-muted/50 sticky top-0 z-10">
          <TableRow>
            <TableHead className="w-[38%]">Raw Location</TableHead>
            <TableHead className="w-[38%]">Geocoded To</TableHead>
            <TableHead className="hidden sm:table-cell w-[9%]">People</TableHead>
            <TableHead className="w-[15%] text-center">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map(raw => {
            const rowKey = raw.location;
            const isExpanded = expandedRow === rowKey;
            return (<>
            <TableRow key={rowKey} className="cursor-pointer" onClick={() => setExpandedRow(isExpanded ? null : rowKey)}>
              <TableCell className="text-sm font-medium truncate">{raw.location}</TableCell>
              <TableCell className="truncate">
                {raw.geocodedPlace ? (
                  <span className="text-sm text-emerald-600">{raw.geocodedPlace}</span>
                ) : (
                  <span className="text-sm text-amber-500 italic">Not linked</span>
                )}
              </TableCell>
              <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{raw.personIds.length}</TableCell>
              <TableCell>
                <div className="flex gap-1 justify-center" onClick={e => e.stopPropagation()}>
                  <Button size="sm" variant="outline" onClick={() => setGeocoding(raw)}>
                    {raw.placeId ? "Remap" : "Geocode"}
                  </Button>
                  {raw.placeId && (
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={unlinkMut.isPending} onClick={() => unlinkMut.mutate(raw.links)}>
                      Unlink
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
            {isExpanded && (
              <TableRow key={`${rowKey}-detail`}>
                <TableCell colSpan={4} className="bg-muted/30 px-4 py-3">
                  <div className="space-y-1 text-sm">
                    <p><span className="text-muted-foreground">Raw:</span> {raw.location}</p>
                    {raw.geocodedPlace && <p><span className="text-muted-foreground">Geocoded to:</span> <span className="text-emerald-600">{raw.geocodedPlace}</span></p>}
                    <p><span className="text-muted-foreground">Used as:</span> {[...raw.fields].join(" & ")} · <span className="text-muted-foreground">People:</span> {raw.personIds.length}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
            </>);
          })}
        </TableBody>
      </Table>
      </div>
      <GeocodeDialog key={geocoding?.location} raw={geocoding} treeId={treeId} onClose={() => setGeocoding(null)} />
    </div>
  );
}
