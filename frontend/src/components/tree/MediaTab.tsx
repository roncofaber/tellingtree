import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { mediaQuery } from "@/lib/queries";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { uploadMedia, deleteMedia, fetchMediaBlob } from "@/api/media";
import { AuthImage } from "@/components/common/AuthImage";
import { useTreeRole } from "@/hooks/useTreeRole";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FilterBar, FilterSelect } from "@/components/common/FilterBar";
import { MediaGridSkeleton } from "@/components/common/Skeleton";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Download, Trash2 } from "lucide-react";
import type { Media } from "@/types/media";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { usePagination } from "@/hooks/usePagination";

function formatSize(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TYPE_OPTIONS = [
  { value: "all", label: "All types" },
  { value: "photo", label: "Photos" },
  { value: "video", label: "Videos" },
  { value: "audio", label: "Audio" },
  { value: "document", label: "Documents" },
  { value: "other", label: "Other" },
];

export function MediaTab({ treeId }: { treeId: string }) {
  const { canEdit } = useTreeRole();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: items, isLoading } = useQuery(mediaQuery(treeId));

  const uploadMut = useTreeMutation(treeId, {
    mutationFn: (file: File) => uploadMedia(treeId, file),
    onSuccess: () => {
      if (fileRef.current) fileRef.current.value = "";
    },
    successMessage: "File uploaded",
  });

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: (id: string) => deleteMedia(treeId, id),
    successMessage: "File deleted",
  });

  const filtered = useMemo(() => {
    let list = items ?? [];
    if (typeFilter !== "all") list = list.filter(m => m.media_type === typeFilter);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter(m => (m.original_filename ?? "").toLowerCase().includes(q) || (m.caption ?? "").toLowerCase().includes(q));
    return list;
  }, [items, typeFilter, search]);

  const { pageItems, ...paging } = usePagination(filtered, 24, `${search}|${typeFilter}`);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadMut.mutate(file);
  };

  if (isLoading) return <MediaGridSkeleton count={8} />;

  const isImage = (m: Media) => m.mime_type?.startsWith("image/");

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <FilterBar
        search={search} onSearch={setSearch} placeholder="Search files…"
        count={`${filtered.length} file${filtered.length !== 1 ? "s" : ""}`}
        action={canEdit && (
          <Button onClick={() => fileRef.current?.click()} disabled={uploadMut.isPending}>
            {uploadMut.isPending ? "Uploading…" : "+ Upload"}
          </Button>
        )}
      >
        <FilterSelect label="Type" value={typeFilter} onChange={setTypeFilter} options={TYPE_OPTIONS} />
      </FilterBar>
      <input ref={fileRef} type="file" className="hidden" onChange={handleUpload} accept="image/*,audio/*,video/*,.pdf,.doc,.docx" />

      {/* Gallery */}
      {filtered.length === 0 ? (
        <EmptyState>{search || typeFilter !== "all" ? "No files match." : "No media yet. Upload photos, documents, or audio."}</EmptyState>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {pageItems.map(m => (
            <div key={m.id} className="group border rounded-lg overflow-hidden bg-card hover:shadow-md transition-shadow">
              {/* Preview */}
              <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
                {isImage(m) ? (
                  <AuthImage treeId={treeId} mediaId={m.id} alt={m.original_filename} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center p-3">
                    <div className="text-2xl mb-1">
                      {m.media_type === "video" ? "🎬" : m.media_type === "audio" ? "🎵" : m.media_type === "document" ? "📄" : "📎"}
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate max-w-full">{m.original_filename}</p>
                  </div>
                )}
              </div>
              {/* Info */}
              <div className="px-2 py-1.5 space-y-0.5">
                <p className="text-xs font-medium truncate" title={m.original_filename}>{m.original_filename}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Badge variant="outline" className="text-[9px] px-1 py-0">{m.media_type}</Badge>
                    <span className="text-[10px] text-muted-foreground">{formatSize(m.size_bytes)}</span>
                  </div>
                  <div className="flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button onClick={async () => {
                      const url = await fetchMediaBlob(treeId, m.id);
                      const a = document.createElement("a");
                      a.href = url; a.download = m.original_filename; a.click();
                      URL.revokeObjectURL(url);
                    }} className="flex items-center justify-center h-7 w-7 rounded-md hover:bg-accent text-muted-foreground hover:text-accent-foreground transition-colors" title="Download">
                      <Download className="h-3 w-3" />
                    </button>
                    {canEdit && <button onClick={() => setConfirmDeleteId(m.id)} className="flex items-center justify-center h-7 w-7 rounded-md hover:bg-destructive/15 text-destructive/70 hover:text-destructive transition-colors disabled:opacity-50" disabled={deleteMut.isPending} title="Delete">
                      <Trash2 className="h-3 w-3" />
                    </button>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination {...paging} />
      <ConfirmDialog
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => { if (confirmDeleteId) deleteMut.mutate(confirmDeleteId); }}
        title="Delete media?"
        message="This file will be permanently deleted."
        confirmLabel="Delete"
        isPending={deleteMut.isPending}
      />
    </div>
  );
}
