import { useState } from "react";
import { toast } from "sonner";
import { authFetch } from "@/api/client";
import { ImportGedcomDialog } from "@/components/tree-settings/ImportGedcomDialog";
import { TrashTab } from "@/components/tree/TrashTab";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/common/SectionCard";
import { useTreeRole } from "@/hooks/useTreeRole";
import { downloadBlob } from "@/lib/download";
import { getErrorMessage } from "@/lib/errors";

export function DataSettings({ treeId, treeSlug }: { treeId: string; treeSlug: string }) {
  const { canEdit } = useTreeRole();
  const [importOpen, setImportOpen] = useState(false);

  const download = async (path: string, filename: string, successMessage: string) => {
    try {
      const resp = await authFetch(`/trees/${treeId}/${path}`);
      if (!resp.ok) throw new Error("Export failed");
      downloadBlob(await resp.blob(), filename);
      toast.success(successMessage);
    } catch (e) { toast.error(getErrorMessage(e)); }
  };

  return (
    <>
      <SectionCard title="GEDCOM" className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Import or export GEDCOM 5.5.1 files compatible with Gramps, Ancestry, Heredis, and other genealogy software.
          The export includes people, families, stories as notes, and media references.
        </p>
        <div className="flex gap-2">
          {canEdit && <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>Import…</Button>}
          <Button variant="outline" size="sm" onClick={() => download("export/gedcom", `${treeSlug}.ged`, "GEDCOM exported")}>Export .ged</Button>
        </div>
      </SectionCard>

      <SectionCard title="Full Backup" className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Download a complete backup as a ZIP archive: all people, relationships, stories, tags,
          media files, and a GEDCOM file. Use this to restore or migrate your tree.
        </p>
        <Button variant="outline" size="sm" onClick={() => download("export/zip", `${treeSlug}-backup.zip`, "Backup downloaded")}>Download backup (.zip)</Button>
      </SectionCard>

      {canEdit && <SectionCard title="Trash"><TrashTab treeId={treeId} /></SectionCard>}
      <ImportGedcomDialog open={importOpen} treeId={treeId} onClose={() => setImportOpen(false)} />
    </>
  );
}
