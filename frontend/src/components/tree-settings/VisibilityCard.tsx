import { useState } from "react";
import { Globe, Lock } from "lucide-react";
import { toast } from "sonner";
import { updateTree } from "@/api/trees";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { useTreeRole } from "@/hooks/useTreeRole";
import { queryKeys } from "@/lib/queryKeys";
import type { Tree } from "@/types/tree";

export function VisibilityCard({ tree }: { tree: Tree }) {
  const { canManage } = useTreeRole();
  const [confirmVisibility, setConfirmVisibility] = useState(false);

  const visibilityMut = useTreeMutation(tree.id, {
    mutationFn: () => updateTree(tree.id, { is_public: !tree.is_public }),
    onSuccess: () => toast.success(tree.is_public ? "Tree is now private" : "Tree is now public"),
    invalidates: [queryKeys.trees.all()],
  });

  return (
    <>
      <Card>
        <CardHeader><CardTitle className="text-base">Visibility</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              {tree.is_public ? (
                <Globe className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <Lock className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {tree.is_public ? "Public" : "Private"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {tree.is_public
                    ? "Anyone with the link can view this tree (read-only)."
                    : "Only invited members can view this tree."}
                </p>
              </div>
            </div>
            {canManage && <Button
              size="sm"
              variant={tree.is_public ? "outline" : "default"}
              disabled={visibilityMut.isPending}
              onClick={() => setConfirmVisibility(true)}
              className="shrink-0"
            >
              {tree.is_public ? "Make private" : "Make public"}
            </Button>}
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmVisibility}
        onClose={() => setConfirmVisibility(false)}
        onConfirm={() => visibilityMut.mutate()}
        title={tree.is_public ? "Make this tree private?" : "Make this tree public?"}
        message={tree.is_public
          ? "Anyone outside the member list will lose access. People with the link will no longer be able to view it."
          : "Anyone with the link will be able to view this tree (read-only), including names, dates, and stories. Make sure you're comfortable sharing this information publicly."}
        confirmLabel={tree.is_public ? "Make private" : "Make public"}
        destructive={tree.is_public}
        isPending={visibilityMut.isPending}
      />
    </>
  );
}
