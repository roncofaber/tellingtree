import { DeleteTreeCard } from "@/components/tree-settings/DeleteTreeCard";
import { MeInTreeCard } from "@/components/tree-settings/MeInTreeCard";
import { TransferOwnershipCard } from "@/components/tree-settings/TransferOwnershipCard";
import { TreeDetailsCard, type TreeDraft } from "@/components/tree-settings/TreeDetailsCard";
import { VisibilityCard } from "@/components/tree-settings/VisibilityCard";
import { MembersTab } from "@/components/tree/MembersTab";
import { useAuth } from "@/hooks/useAuth";
import { useTreeRole } from "@/hooks/useTreeRole";
import type { Tree } from "@/types/tree";

export function GeneralSettings({ tree, draft, onDraftChange }: {
  tree: Tree;
  draft: TreeDraft | null;
  onDraftChange: (draft: TreeDraft | null) => void;
}) {
  const { user } = useAuth();
  const { canManage } = useTreeRole();

  return (
    <>
      <TreeDetailsCard tree={tree} draft={draft} onDraftChange={onDraftChange} />
      <VisibilityCard tree={tree} />
      <MeInTreeCard treeId={tree.id} />

      <div>
        <h2 className="text-base font-semibold mb-3 px-1">Members</h2>
        <MembersTab treeId={tree.id} canManage={canManage} />
      </div>

      {user?.id === tree.owner_id && (
        <div className="pt-4">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="h-px flex-1 bg-destructive/20" />
            <span className="text-xs font-semibold uppercase tracking-widest text-destructive/60">Danger zone</span>
            <div className="h-px flex-1 bg-destructive/20" />
          </div>
          <div className="space-y-3">
            <TransferOwnershipCard tree={tree} />
            <DeleteTreeCard tree={tree} />
          </div>
        </div>
      )}
    </>
  );
}
