import { useNavigate } from "react-router-dom";
import { updateTree } from "@/api/trees";
import { FormField, FormGroup } from "@/components/common/FormField";
import { TreeIcon } from "@/components/tree/TreeIcon";
import { TreeIconPicker } from "@/components/tree/TreeIconPicker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { useTreeRole } from "@/hooks/useTreeRole";
import { getErrorMessage } from "@/lib/errors";
import { queryKeys } from "@/lib/queryKeys";
import type { Tree } from "@/types/tree";

export interface TreeDraft { name: string; description: string; slug: string; icon: string }

export function TreeDetailsCard({ tree, draft, onDraftChange }: {
  tree: Tree;
  /** What is being typed, or null when not editing. */
  draft: TreeDraft | null;
  onDraftChange: (draft: TreeDraft | null) => void;
}) {
  const navigate = useNavigate();
  const { canManage } = useTreeRole();

  const updateMut = useTreeMutation(tree.id, {
    mutationFn: ({ name, description, slug, icon }: TreeDraft) =>
      updateTree(tree.id, { name, description: description || null, icon, slug: slug && slug !== tree.slug ? slug : undefined }),
    onSuccess: (updated) => {
      onDraftChange(null);
      if (updated.slug !== tree.slug) navigate(`/trees/${updated.slug}/manage`, { replace: true });
    },
    successMessage: "Tree updated",
    invalidates: [queryKeys.trees.all()],
  });

  const set = (patch: Partial<TreeDraft>) => { if (draft) onDraftChange({ ...draft, ...patch }); };

  const startEdit = () => onDraftChange({
    name: tree.name, description: tree.description ?? "", slug: tree.slug, icon: tree.icon ?? "TreePine",
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Tree details</CardTitle>
          {canManage && !draft && <Button variant="outline" size="sm" onClick={startEdit}>Edit</Button>}
        </div>
      </CardHeader>
      <CardContent>
        {draft ? (
          <div className="space-y-4">
            <FormField label="Name" small className="space-y-1.5"><Input value={draft.name} onChange={(e) => set({ name: e.target.value })} /></FormField>
            <FormField label="Description" small className="space-y-1.5"><Textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} rows={3} placeholder="A short description of this tree…" /></FormField>
            <FormGroup label="Icon" small className="space-y-1.5"><TreeIconPicker value={draft.icon} onChange={(icon) => set({ icon })} /></FormGroup>
            <FormField label="URL slug" small className="space-y-1.5">
              <Input
                value={draft.slug}
                onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-") })}
                placeholder="my-family-tree"
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Used in the URL: <span className="font-mono">/trees/{draft.slug || "…"}</span>
                {draft.slug && draft.slug !== tree.slug && <span className="text-amber-600"> · existing links will break</span>}
              </p>
            </FormField>
            {updateMut.error && <p className="text-sm text-destructive">{getErrorMessage(updateMut.error)}</p>}
            <div className="flex gap-2 pt-1">
              <Button size="sm" disabled={updateMut.isPending} onClick={() => updateMut.mutate(draft)}>{updateMut.isPending ? "Saving…" : "Save changes"}</Button>
              <Button size="sm" variant="outline" onClick={() => onDraftChange(null)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted-foreground">Name</dt>
            <dd className="font-medium">{tree.name}</dd>

            <dt className="text-muted-foreground">URL slug</dt>
            <dd className="font-mono text-xs text-muted-foreground">/trees/{tree.slug}</dd>

            <dt className="text-muted-foreground">Description</dt>
            <dd className={tree.description ? "" : "text-muted-foreground italic"}>
              {tree.description || "No description set"}
            </dd>

            <dt className="text-muted-foreground">Icon</dt>
            <dd className="flex items-center gap-2">
              <TreeIcon name={tree.icon} className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground text-xs">{tree.icon ?? "TreePine"}</span>
            </dd>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
