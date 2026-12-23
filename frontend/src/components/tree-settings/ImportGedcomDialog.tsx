import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { importGedcomStreaming, type ImportProgress, type ImportResult } from "@/api/imports";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import { queryKeys } from "@/lib/queryKeys";

function ImportForm({ treeId, onClose }: { treeId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [importing,      setImporting]      = useState(false);
  const [importResult,   setImportResult]   = useState<ImportResult | null>(null);
  const [importError,    setImportError]    = useState<string | null>(null);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [selectedFile,   setSelectedFile]   = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImport = async () => {
    if (!selectedFile) return;
    setImporting(true); setImportResult(null); setImportError(null); setImportProgress(null);
    try {
      const result = await importGedcomStreaming(treeId, selectedFile, (event) => {
        setImportProgress(event);
      });
      setImportResult(result);
    } catch (e) {
      setImportError(getErrorMessage(e));
    } finally {
      setImporting(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.tree.all(treeId) });
    }
  };

  return (
    <>
      <DialogHeader>
        <div className="flex items-center justify-between">
          <DialogTitle>Import GEDCOM</DialogTitle>
          {!importing && (
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground" onClick={onClose}>
              <span className="sr-only">Close</span>&times;
            </Button>
          )}
        </div>
      </DialogHeader>

      {importResult ? (
        <div className="space-y-4">
          <div className="rounded-lg border p-4 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">People added</span><span className="font-semibold">{importResult.persons_created}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Relationships added</span><span className="font-semibold">{importResult.relationships_created}</span></div>
            {importResult.skipped > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Skipped</span><span className="font-semibold">{importResult.skipped}</span></div>}
            {importResult.duplicates_skipped > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Duplicates skipped</span><span className="font-semibold">{importResult.duplicates_skipped}</span></div>}
          </div>
          {importResult.errors.length > 0 && (
            <div className="text-xs text-destructive space-y-1 max-h-32 overflow-y-auto">
              {importResult.errors.map((e, i) => <p key={i}>{e}</p>)}
            </div>
          )}
          <Button className="w-full" onClick={onClose}>Done</Button>
        </div>
      ) : importing && importProgress ? (
        <div className="space-y-4 py-2">
          <p className="text-sm font-medium">
            {importProgress.phase === "parsing" && "Parsing file..."}
            {importProgress.phase === "persons" && `Importing people... ${importProgress.current ?? 0} / ${importProgress.total ?? "?"}`}
            {importProgress.phase === "relationships" && `Creating relationships... ${importProgress.current ?? 0} / ${importProgress.total ?? "?"}`}
          </p>
          {importProgress.total && importProgress.current !== undefined && (
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${Math.round((importProgress.current / importProgress.total) * 100)}%` }}
              />
            </div>
          )}
          {importError && <p className="text-sm text-destructive">{importError}</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Select a <code>.ged</code> file to import.</p>
          <p className="text-xs text-blue-600 bg-blue-50 border border-blue-200 rounded px-3 py-2">
            Duplicate detection is enabled. People with matching names and dates will be reused instead of duplicated.
          </p>
          <input ref={fileRef} type="file" accept=".ged,.gedcom" className="hidden"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          />
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => fileRef.current?.click()}>Choose file</Button>
            <span className="text-sm text-muted-foreground truncate">{selectedFile?.name ?? "No file selected"}</span>
          </div>
          {importError && <p className="text-sm text-destructive">{importError}</p>}
          <Button className="w-full" onClick={handleImport} disabled={!selectedFile || importing}>{importing ? "Uploading…" : "Import"}</Button>
        </div>
      )}
    </>
  );
}

export function ImportGedcomDialog({ open, treeId, onClose }: { open: boolean; treeId: string; onClose: () => void }) {
  return (
    <Dialog open={open}>
      <DialogContent showCloseButton={false}>
        <ImportForm treeId={treeId} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
