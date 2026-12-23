import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { transferTree } from "@/api/trees";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { EMPTY_LIST } from "@/lib/constants";
import { membersQuery } from "@/lib/queries";
import { queryKeys } from "@/lib/queryKeys";
import type { Tree } from "@/types/tree";

export function TransferOwnershipCard({ tree }: { tree: Tree }) {
  const navigate = useNavigate();
  const [transferTargetId, setTransferTargetId] = useState("");
  const [confirmTransfer, setConfirmTransfer] = useState(false);

  const { data: members = EMPTY_LIST } = useQuery(membersQuery(tree.id));
  const transferableMembers = members.filter(m => m.user_id !== tree.owner_id);
  const transferTarget = transferableMembers.find(m => m.user_id === transferTargetId);

  const transferMut = useTreeMutation(tree.id, {
    mutationFn: () => transferTree(tree.id, transferTargetId),
    onSuccess: () => {
      toast.success(`Ownership transferred to ${transferTarget?.username || "member"}`);
      navigate("/dashboard");
    },
    invalidates: [queryKeys.trees.all()],
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transfer ownership</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Hand this tree over to another member. You stay on as an admin.
            Required before deleting your account if you own trees.
          </p>
          {transferableMembers.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              No other members to transfer to. Invite a member first from the Members section above.
            </p>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <Select
                value={transferTargetId || undefined}
                onValueChange={(v) => { if (v !== null) setTransferTargetId(v); }}
              >
                <SelectTrigger className="w-full sm:w-64 h-9">
                  <SelectValue placeholder="Select new owner…" />
                </SelectTrigger>
                <SelectContent>
                  {transferableMembers.map(m => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      {m.username || m.user_id.slice(0, 8)} <span className="text-xs text-muted-foreground">({m.role})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={!transferTargetId || transferMut.isPending}
                onClick={() => setConfirmTransfer(true)}
              >
                Transfer ownership
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmTransfer}
        onClose={() => setConfirmTransfer(false)}
        onConfirm={() => transferMut.mutate()}
        title={`Transfer ownership to ${transferTarget?.username || "this member"}?`}
        message={`${transferTarget?.username || "They"} will become the sole owner of "${tree.name}". You stay on as an admin, and only they can transfer it back.`}
        confirmLabel="Transfer ownership"
        destructive
        isPending={transferMut.isPending}
      />
    </>
  );
}
