import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import * as f3 from "family-chart";
import { TreePine, UserPlus } from "lucide-react";
import { AddPersonDialog, type AddPersonRelationship } from "@/components/common/AddPersonDialog";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { FamilyChartView } from "@/components/graph/FamilyChartView";
import { GraphPersonPanel } from "@/components/graph/GraphPersonPanel";
import { type CardStyle, type GraphMode, GraphToolbar } from "@/components/graph/GraphToolbar";
import { Button } from "@/components/ui/button";
import { useTreeRole } from "@/hooks/useTreeRole";
import { EMPTY_LIST } from "@/lib/constants";
import { buildPedigreeData, findDefaultRoot, toFamilyChartData } from "@/lib/familyChart";
import { loadGraphSettings, saveGraphSettings } from "@/lib/graphSettings";
import { personsQuery, relationshipsQuery, treePlacesQuery } from "@/lib/queries";

export function GraphTab({ treeId }: { treeId: string }) {
  const [searchParams] = useSearchParams();
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const settings = useMemo(() => loadGraphSettings(treeId), [treeId]);

  const urlRoot = searchParams.get("root");
  const { canEdit } = useTreeRole();
  const [addRelative,      setAddRelative]      = useState<AddPersonRelationship | null>(null);
  const [rootPersonId,     setRootPersonId]     = useState<string | null>(urlRoot ?? settings.defaultRootPersonId);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [depth, setDepth] = useState(settings.maxDepth || 3);
  const [maxDepthAvail, setMaxDepthAvail] = useState<{ ancestry: number; progeny: number } | null>(null);

  useEffect(() => {
    function onKeydown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedPersonId(null);
    }
    document.addEventListener("keydown", onKeydown);
    return () => document.removeEventListener("keydown", onKeydown);
  }, []);
  const [viewMode, setViewMode] = useState<GraphMode>("tree");
  const [cardStyle, setCardStyle] = useState<CardStyle>(settings.cardStyle ?? "card");
  const chartRef = useRef<f3.Chart | null>(null);

  const [lastUrlRoot, setLastUrlRoot] = useState(urlRoot);
  if (urlRoot !== lastUrlRoot) {
    setLastUrlRoot(urlRoot);
    if (urlRoot) setRootPersonId(urlRoot);
  }

  const { data: persons = EMPTY_LIST, isLoading: pLoad, isError: pErr } = useQuery(personsQuery(treeId));
  const { data: relationships = EMPTY_LIST, isLoading: rLoad, isError: rErr } = useQuery(relationshipsQuery(treeId));
  const { data: places = EMPTY_LIST } = useQuery(treePlacesQuery(treeId));

  const placeById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of places) map.set(p.id, p.display_name);
    return map;
  }, [places]);

  const rootId = useMemo(() => {
    if (!persons.length) return "";
    const wanted = rootPersonId ?? findDefaultRoot(persons, relationships);
    return persons.some((p) => p.id === wanted) ? wanted : persons[0].id;
  }, [persons, relationships, rootPersonId]);

  // Full tree data never depends on rootId — changing root only updates the chart's
  // internal main pointer via updateMainId, without triggering a full reinit.
  const fullTreeData = useMemo(
    () => persons.length ? toFamilyChartData(persons, relationships) : [],
    [persons, relationships],
  );

  const pedigreeData = useMemo(() => {
    if (!persons.length || !rootId) return [];
    const ped = buildPedigreeData(persons, relationships, rootId, depth > 0 ? depth : undefined);
    return toFamilyChartData(ped.persons, ped.relationships);
  }, [persons, relationships, rootId, depth]);

  const chartData = viewMode === "pedigree" ? pedigreeData : fullTreeData;

  const handleSelect = useCallback((personId: string) => {
    setSelectedPersonId(personId);
  }, []);

  const handleRecenter = useCallback((personId: string) => {
    setRootPersonId(personId);
    saveGraphSettings(treeId, { ...loadGraphSettings(treeId), defaultRootPersonId: personId });
  }, [treeId]);

  const handleDepthChange = useCallback((d: number) => {
    setDepth(d);
    const chart = chartRef.current;
    if (chart) {
      chart.setAncestryDepth((d > 0 ? d : undefined) as unknown as number);
      chart.setProgenyDepth((d > 0 ? d : undefined) as unknown as number);
      try { chart.updateTree({ tree_position: "fit" }); } catch { /* */ }
    }
    saveGraphSettings(treeId, { ...loadGraphSettings(treeId), maxDepth: d });
  }, [treeId]);

  const handleCardStyleChange = (style: CardStyle) => {
    setCardStyle(style);
    saveGraphSettings(treeId, { ...loadGraphSettings(treeId), cardStyle: style });
  };

  const graphWrapRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    function onChange() { setIsFullscreen(!!document.fullscreenElement); }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFullscreen() {
    if (!isFullscreen) graphWrapRef.current?.requestFullscreen?.();
    else document.exitFullscreen?.();
  }

  if (pLoad || rLoad) return <LoadingSpinner />;
  if (pErr  || rErr)  return (
    <div className="flex flex-col items-center gap-2 py-16 text-destructive">
      <p className="font-medium">Failed to load graph data.</p>
      <p className="text-sm text-muted-foreground">Check your connection and try refreshing.</p>
    </div>
  );

  // Empty tree state
  if (!persons.length) return (
    <div className="flex flex-col items-center gap-6 py-20">
      <div className="rounded-2xl border-2 border-dashed border-muted-foreground/20 p-8 text-center max-w-sm">
        <TreePine className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-1">Start your family tree</h3>
        <p className="text-sm text-muted-foreground mb-4">Add the first person to begin building your family tree.</p>
        {canEdit && <Button onClick={() => setAddRelative({ anchorId: "", anchorName: "", relation: "child" })}>
          <UserPlus className="h-4 w-4 mr-2" />
          Add First Person
        </Button>}
      </div>
      <AddPersonDialog open={!!addRelative} treeId={treeId} relationship={addRelative} onClose={() => setAddRelative(null)} />
    </div>
  );

  const selectedPerson = selectedPersonId ? persons.find(p => p.id === selectedPersonId) : null;

  return (
    <>
      <div
        ref={graphWrapRef}
        style={{ height: isFullscreen ? "100dvh" : "calc(100vh - 220px)", minHeight: 400 }}
        className="relative border rounded-xl overflow-hidden family-chart-light"
      >
        <FamilyChartView
          data={chartData}
          mainId={rootId}
          treeId={treeId}
          myPersonId={settings.myPersonId}
          onSelect={handleSelect}
          onRecenter={handleRecenter}
          onAddRelative={setAddRelative}
          chartRefOut={chartRef}
          initialDepth={viewMode === "pedigree" ? undefined : (depth || undefined)}
          horizontal={viewMode === "pedigree"}
          cardStyle={cardStyle}
          onMaxDepth={setMaxDepthAvail}
        />

        <GraphToolbar
          persons={persons}
          depth={depth}
          maxDepth={maxDepthAvail ? Math.max(maxDepthAvail.ancestry, maxDepthAvail.progeny) : Infinity}
          mode={viewMode}
          cardStyle={cardStyle}
          isFullscreen={isFullscreen}
          onDepthChange={handleDepthChange}
          onFit={() => chartRef.current?.updateTree({ tree_position: "fit" })}
          onModeChange={setViewMode}
          onCardStyleChange={handleCardStyleChange}
          onFind={handleRecenter}
          onToggleFullscreen={toggleFullscreen}
        />

        <p className="absolute bottom-2 right-2 hidden sm:block text-xs text-muted-foreground pointer-events-none select-none">
          Click to inspect · Dbl-click or Ctrl+click to re-center · Scroll to zoom · Drag to pan
        </p>

        {/* Side panel (non-modal, graph stays interactive) */}
        {selectedPerson && (
          <GraphPersonPanel
            person={selectedPerson}
            persons={persons}
            relationships={relationships}
            placeById={placeById}
            treeId={treeId}
            treeSlug={treeSlug!}
            onSelect={handleSelect}
            onRecenter={handleRecenter}
            onAddRelative={setAddRelative}
            onClose={() => setSelectedPersonId(null)}
          />
        )}
      </div>

      <AddPersonDialog open={!!addRelative} treeId={treeId} relationship={addRelative} onClose={() => setAddRelative(null)} />
    </>
  );
}
