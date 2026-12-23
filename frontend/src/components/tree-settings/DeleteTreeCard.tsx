import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { deleteTree } from "@/api/trees";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import { queryKeys } from "@/lib/queryKeys";
import type { Tree } from "@/types/tree";

export function DeleteTreeCard({ tree }: { tree: Tree }) {
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const deleteMut = useMutation({
    mutationFn: () => deleteTree(tree.id),
    onSuccess: () => navigate("/dashboard"),
    meta: { successMessage: "Tree deleted", invalidates: [queryKeys.trees.list()] },
  });

  return (
    <>
      <Card className="border-destructive/40">
        <CardHeader><CardTitle className="text-base text-destructive">Delete tree</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Permanently delete this tree and all its data. This cannot be undone.
          </p>
          <Button variant="destructive" size="sm" className="shrink-0 ml-4" onClick={() => setDeleteOpen(true)}>Delete tree</Button>
        </CardContent>
      </Card>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete "{tree.name}"?</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This will permanently delete the tree and <strong>all its data</strong> — every person, relationship, story, and media file. This cannot be undone.
            </p>
            {deleteMut.error && (
              <p className="text-sm text-destructive">
                {getErrorMessage(deleteMut.error)}
              </p>
            )}
            <div className="flex gap-2">
              <Button variant="destructive" className="flex-1" disabled={deleteMut.isPending}
                onClick={() => deleteMut.mutate()}
              >
                {deleteMut.isPending ? "Deleting…" : "Yes, delete everything"}
              </Button>
              <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
