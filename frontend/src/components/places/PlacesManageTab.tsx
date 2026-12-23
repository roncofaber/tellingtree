import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight } from "lucide-react";
import { deletePlace, type PlaceDetail } from "@/api/places";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { EditPlaceDialog } from "@/components/places/EditPlaceDialog";
import { PlaceRow } from "@/components/places/PlaceRow";
import { RawLocationsTab } from "@/components/places/RawLocationsTab";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { downloadBlob } from "@/lib/download";
import { treePlaceDetailsQuery } from "@/lib/queries";
import { queryKeys } from "@/lib/queryKeys";
import type { Place } from "@/types/place";

function exportGeoJSON(places: PlaceDetail[]) {
  const features = places
    .filter(p => p.lat != null && p.lon != null)
    .map(p => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lon, p.lat] },
      properties: {
        name: p.display_name,
        city: p.city ?? null,
        region: p.region ?? null,
        country: p.country ?? null,
        persons: p.persons.map(pr => `${pr.name} (${pr.field})`).join("; "),
        person_count: p.persons.length,
        geocoder: p.geocoder ?? null,
      },
    }));
  const blob = new Blob([JSON.stringify({ type: "FeatureCollection", features }, null, 2)], { type: "application/geo+json" });
  downloadBlob(blob, "places.geojson");
}

export function PlacesManageTab({ treeId }: { treeId: string }) {
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const [search,          setSearch]          = useState("");
  const [editing,         setEditing]         = useState<Place | null>(null);
  const [deleting,        setDeleting]        = useState<Place | null>(null);
  const [collapsedCountries, setCollapsedCountries] = useState<Set<string>>(new Set());

  const { data: places, isLoading } = useQuery(treePlaceDetailsQuery(treeId));

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: (id: string) => deletePlace(id),
    successMessage: "Place deleted",
    invalidates: [queryKeys.places.all()],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (places ?? []).filter(p =>
      !q || p.display_name.toLowerCase().includes(q) || (p.country ?? "").toLowerCase().includes(q)
    );
  }, [places, search]);

  // Group filtered places by country, alphabetical, Unknown last
  const byCountry = useMemo(() => {
    const map = new Map<string, PlaceDetail[]>();
    for (const p of filtered) {
      const key = p.country ?? "Unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return [...map.entries()].sort(([a], [b]) => {
      if (a === "Unknown") return 1;
      if (b === "Unknown") return -1;
      return a.localeCompare(b);
    });
  }, [filtered]);

  const toggleCountry = useCallback((country: string) => {
    setCollapsedCountries(prev => {
      const next = new Set(prev);
      if (next.has(country)) next.delete(country); else next.add(country);
      return next;
    });
  }, []);

  const allCollapsed = byCountry.length > 0 && byCountry.every(([c]) => collapsedCountries.has(c));
  const toggleAll = () => {
    if (allCollapsed) setCollapsedCountries(new Set());
    else setCollapsedCountries(new Set(byCountry.map(([c]) => c)));
  };

  if (isLoading) return <LoadingSpinner />;

  const geocoded   = (places ?? []).filter(p => p.lat !== null).length;
  const ungeocoded = (places ?? []).length - geocoded;

  return (
    <div className="space-y-3">
      <Tabs defaultValue="geocoded">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <TabsList>
            <TabsTrigger value="geocoded">Places ({places?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="raw">Raw Locations</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            {ungeocoded > 0 && <Badge variant="outline" className="text-xs">{ungeocoded} missing coords</Badge>}
            {geocoded > 0   && <Badge variant="secondary" className="text-xs">{geocoded} geocoded</Badge>}
          </div>
        </div>

        <TabsContent value="geocoded">
          <div className="space-y-3">
            {/* Table toolbar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Input placeholder="Filter places…" value={search} onChange={e => setSearch(e.target.value)} className="h-8 w-full sm:w-48" />
                {byCountry.length > 1 && (
                  <button
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    onClick={toggleAll}
                  >
                    {allCollapsed ? "Expand all" : "Collapse all"}
                  </button>
                )}
              </div>
              {filtered.length > 0 && (
                <button
                  className="text-xs px-2 py-1 rounded border bg-background border-border hover:bg-muted transition-colors"
                  onClick={() => exportGeoJSON(filtered)}
                  title="Download visible places as GeoJSON"
                >
                  Export GeoJSON
                </button>
              )}
            </div>

            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                {search ? "No places match." : "No places yet. Link a location to a person to get started."}
              </p>
            ) : (
              <div className="border rounded-lg">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Place</TableHead>
                    <TableHead className="hidden md:table-cell">Coordinates</TableHead>
                    <TableHead className="hidden lg:table-cell">People</TableHead>
                    <TableHead className="hidden sm:table-cell">Source</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                {byCountry.map(([country, countryPlaces]) => {
                  const collapsed = collapsedCountries.has(country);
                  return (
                    <tbody key={country}>
                      {/* Country header row */}
                      <tr
                        className="cursor-pointer border-t-2 border-border bg-muted/50 hover:bg-muted transition-colors"
                        onClick={() => toggleCountry(country)}
                      >
                        <td colSpan={5} className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            {collapsed
                              ? <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              : <ChevronDown  className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            }
                            <span className="text-sm font-semibold">{country}</span>
                            <Badge variant="secondary" className="text-xs font-normal">{countryPlaces.length}</Badge>
                          </div>
                        </td>
                      </tr>

                      {/* Place rows */}
                      {!collapsed && countryPlaces.map(p => (
                        <PlaceRow
                          key={p.id}
                          place={p}
                          treeSlug={treeSlug!}
                          isDeleting={deleteMut.isPending}
                          onEdit={() => setEditing(p)}
                          onDelete={() => setDeleting(p)}
                        />
                      ))}
                    </tbody>
                  );
                })}
              </Table>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="raw">
          <RawLocationsTab treeId={treeId} />
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) deleteMut.mutate(deleting.id); }}
        title={`Delete "${deleting?.display_name}"?`}
        message="People linked to this place keep the written location, but lose the map position."
        isPending={deleteMut.isPending}
      />
      <EditPlaceDialog key={editing?.id} place={editing} treeId={treeId} onClose={() => setEditing(null)} />
    </div>
  );
}
