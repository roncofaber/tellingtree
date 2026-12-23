import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ErrorMessage } from "@/components/common/ErrorMessage";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { PageHeader } from "@/components/common/PageHeader";
import { PageTitle } from "@/components/common/Page";
import { AppearanceSettings } from "@/components/tree-settings/AppearanceSettings";
import { DataSettings } from "@/components/tree-settings/DataSettings";
import { GeneralSettings } from "@/components/tree-settings/GeneralSettings";
import { PlacesSettings } from "@/components/tree-settings/PlacesSettings";
import type { TreeDraft } from "@/components/tree-settings/TreeDetailsCard";
import { TreeHealthTab } from "@/components/tree/TreeHealthTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTreeRole } from "@/hooks/useTreeRole";
import { getErrorMessage } from "@/lib/errors";
import { treeQuery } from "@/lib/queries";
import type { Tree } from "@/types/tree";

function TreeSettings({ tree }: { tree: Tree }) {
  const { canEdit } = useTreeRole();
  const [searchParams] = useSearchParams();
  // Kept here, so what is being typed survives a look at another tab
  const [draft, setDraft] = useState<TreeDraft | null>(null);

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      <PageHeader items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: tree.name,   href: `/trees/${tree.slug}` },
        { label: "Settings" },
      ]} />
      <div className="max-w-6xl mx-auto w-full"><PageTitle>Tree settings</PageTitle></div>

      <Tabs defaultValue={searchParams.get("tab") || "general"} className="flex-1 flex flex-col min-h-0">
        <TabsList className="overflow-x-auto flex-nowrap w-full justify-start shrink-0 max-w-6xl mx-auto">
          <TabsTrigger value="general"    className="shrink-0 sm:flex-1">General</TabsTrigger>
          <TabsTrigger value="appearance" className="shrink-0 sm:flex-1">Appearance</TabsTrigger>
          {canEdit && <TabsTrigger value="health"     className="shrink-0 sm:flex-1">Health</TabsTrigger>}
          {canEdit && <TabsTrigger value="places"     className="shrink-0 sm:flex-1">Places</TabsTrigger>}
          <TabsTrigger value="data"       className="shrink-0 sm:flex-1">{canEdit ? "Data & Trash" : "Data"}</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-4 overflow-auto min-h-0">
          <div className="max-w-6xl mx-auto w-full space-y-4">
            <GeneralSettings tree={tree} draft={draft} onDraftChange={setDraft} />
          </div>
        </TabsContent>
        <TabsContent value="appearance" className="mt-4 overflow-auto min-h-0">
          <div className="max-w-6xl mx-auto w-full space-y-4">
            <AppearanceSettings treeId={tree.id} />
          </div>
        </TabsContent>
        <TabsContent value="health" className="mt-4 overflow-auto min-h-0">
          <div className="max-w-6xl mx-auto w-full">
            <TreeHealthTab treeId={tree.id} />
          </div>
        </TabsContent>
        <TabsContent value="places" className="mt-4 overflow-auto min-h-0">
          <div className="max-w-6xl mx-auto w-full space-y-4">
            <PlacesSettings treeId={tree.id} />
          </div>
        </TabsContent>
        <TabsContent value="data" className="mt-4 overflow-auto min-h-0">
          <div className="max-w-6xl mx-auto w-full space-y-4">
            <DataSettings treeId={tree.id} treeSlug={tree.slug} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function TreeManagePage() {
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const { data: tree, isLoading, error } = useQuery(treeQuery(treeSlug));

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={getErrorMessage(error)} />;
  if (!tree) return null;
  return <TreeSettings key={tree.id} tree={tree} />;
}
