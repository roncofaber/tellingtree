import { lazy, Suspense, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { updatePerson } from "@/api/persons";
import { searchPlaces, updatePlace } from "@/api/places";
import { FormField } from "@/components/common/FormField";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { EMPTY_LIST } from "@/lib/constants";
import { getFullName } from "@/lib/person";
import { personsQuery } from "@/lib/queries";
import { queryKeys } from "@/lib/queryKeys";
import type { Place } from "@/types/place";

const PickerMap = lazy(() => import("@/components/tree/PlacesMap").then(m => ({ default: m.PickerMap })));

export function EditPlaceDialog({ place, treeId, onClose }: { place: Place | null; treeId: string; onClose: () => void }) {
  const [displayName, setDisplayName] = useState(place?.display_name ?? "");
  const [city,        setCity]        = useState(place?.city        ?? "");
  const [region,      setRegion]      = useState(place?.region      ?? "");
  const [country,     setCountry]     = useState(place?.country     ?? "");
  const [lat,         setLat]         = useState(String(place?.lat  ?? ""));
  const [lon,         setLon]         = useState(String(place?.lon  ?? ""));
  const [showPicker,  setShowPicker]  = useState(false);
  const [reSearch,    setReSearch]    = useState("");
  const [reResults,   setReResults]   = useState<Place[]>([]);
  const [reLoading,   setReLoading]   = useState(false);
  const [showRemap,   setShowRemap]   = useState(false);

  const doReSearch = async () => {
    if (reSearch.trim().length < 2) return;
    setReLoading(true);
    try {
      const results = await searchPlaces(reSearch.trim());
      setReResults(results);
    } catch { setReResults([]); }
    finally { setReLoading(false); }
  };

  const applyReResult = (p: Place) => {
    setDisplayName(p.display_name);
    setCity(p.city ?? "");
    setRegion(p.region ?? "");
    setCountry(p.country ?? "");
    setLat(String(p.lat ?? ""));
    setLon(String(p.lon ?? ""));
    setShowRemap(false);
    setReSearch("");
    setReResults([]);
  };

  // Persons linked to this place (from cache — no extra request)
  const { data: persons = EMPTY_LIST } = useQuery({ ...personsQuery(treeId), enabled: !!place });

  const linked = useMemo(() => {
    if (!place) return [];
    const rows: { personId: string; name: string; rawString: string | null; field: "birth" | "death" }[] = [];
    for (const p of persons) {
      const name = getFullName(p);
      if (p.birth_place_id === place.id) rows.push({ personId: p.id, name, rawString: p.birth_location ?? null, field: "birth" });
      if (p.death_place_id === place.id) rows.push({ personId: p.id, name, rawString: p.death_location ?? null, field: "death" });
    }
    return rows;
  }, [place, persons]);

  const saveMut = useTreeMutation(treeId, {
    mutationFn: () => updatePlace(place!.id, { display_name: displayName, city: city||null, region: region||null, country: country||null, lat: lat ? parseFloat(lat) : null, lon: lon ? parseFloat(lon) : null }),
    onSuccess: () => onClose(),
    successMessage: "Place updated",
    invalidates: [queryKeys.places.all()],
  });

  const unlinkMut = useTreeMutation(treeId, {
    mutationFn: ({ personId, field }: { personId: string; field: "birth" | "death" }) =>
      updatePerson(treeId, personId, field === "birth" ? { birth_place_id: null } : { death_place_id: null }),
  });

  const handleMapPick = (pickedLat: number, pickedLon: number) => {
    setLat(pickedLat.toFixed(6));
    setLon(pickedLon.toFixed(6));
  };

  return (
    <Dialog open={!!place} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit Place</DialogTitle></DialogHeader>

        {/* Re-geocode */}
        <div className="space-y-2">
          <button
            type="button"
            className="text-xs text-primary hover:underline"
            onClick={() => setShowRemap(r => !r)}
          >
            {showRemap ? "Cancel re-geocode" : "Re-geocode this place"}
          </button>
          {showRemap && (
            <div className="space-y-2 rounded-lg border bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Search for the correct location — selecting a result will replace all fields.</p>
              <div className="flex gap-2">
                <Input
                  value={reSearch}
                  onChange={e => setReSearch(e.target.value)}
                  placeholder="Search for correct place…"
                  className="h-8 text-sm"
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); doReSearch(); } }}
                />
                <Button type="button" size="sm" className="h-8" onClick={doReSearch} disabled={reLoading || reSearch.trim().length < 2}>
                  {reLoading ? "…" : "Search"}
                </Button>
              </div>
              {reResults.length > 0 && (
                <div className="space-y-1 max-h-[200px] overflow-y-auto">
                  {reResults.map(r => (
                    <button
                      key={r.id}
                      type="button"
                      className="w-full text-left rounded-md border bg-card px-3 py-2 text-sm hover:border-primary/50 hover:bg-accent transition-colors"
                      onClick={() => applyReResult(r)}
                    >
                      <p className="font-medium">{r.display_name}</p>
                      {r.lat !== null && r.lon !== null && (
                        <p className="text-[10px] text-muted-foreground font-mono">{r.lat.toFixed(4)}, {r.lon.toFixed(4)}</p>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <form onSubmit={e => { e.preventDefault(); saveMut.mutate(); }} className="space-y-3">
          <FormField label="Display Name" small><Input value={displayName} onChange={e => setDisplayName(e.target.value)} required /></FormField>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <FormField label="City" small><Input value={city} onChange={e => setCity(e.target.value)} /></FormField>
            <FormField label="Region" small><Input value={region} onChange={e => setRegion(e.target.value)} /></FormField>
            <FormField label="Country" small><Input value={country} onChange={e => setCountry(e.target.value)} /></FormField>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">Coordinates</span>
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => setShowPicker(s => !s)}
              >
                {showPicker ? "Hide map" : "Pick on map"}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Input value={lat} onChange={e => setLat(e.target.value)} aria-label="Latitude" placeholder="45.8674" />
              <Input value={lon} onChange={e => setLon(e.target.value)} aria-label="Longitude" placeholder="8.9821" />
            </div>
            {showPicker && (
              <div className="mt-2 rounded-lg overflow-hidden border">
                <p className="text-xs text-muted-foreground px-2 py-1 bg-muted border-b">Click on the map to set coordinates</p>
                <Suspense fallback={<div className="h-[200px]"><LoadingSpinner /></div>}>
                  <PickerMap
                    lat={lat ? parseFloat(lat) : null}
                    lon={lon ? parseFloat(lon) : null}
                    onPick={handleMapPick}
                  />
                </Suspense>
              </div>
            )}
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" disabled={saveMut.isPending} className="flex-1">{saveMut.isPending ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>

        {/* Linked raw strings */}
        {linked.length > 0 && (
          <div className="border-t pt-3 mt-1 space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Linked raw strings</p>
            <div className="space-y-1">
              {linked.map((row, i) => (
                <div key={i} className="flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-medium truncate">{row.name}</p>
                    <p className="text-muted-foreground break-all font-mono">
                      {row.rawString ?? <em>no raw string</em>}
                    </p>
                    <Badge variant="outline" className="text-xs capitalize">{row.field}</Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0 h-7 text-xs text-muted-foreground hover:text-destructive"
                    disabled={unlinkMut.isPending}
                    onClick={() => unlinkMut.mutate({ personId: row.personId, field: row.field })}
                  >
                    Unlink
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
