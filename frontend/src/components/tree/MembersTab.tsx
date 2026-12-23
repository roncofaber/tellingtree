import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getErrorMessage } from "@/lib/errors";
import { invitesQuery, membersQuery, userLookupQuery } from "@/lib/queries";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { toast } from "sonner";
import { addMember, updateMember, removeMember } from "@/api/trees";
import { createInvite, revokeInvite } from "@/api/invites";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { MemberRole } from "@/types/tree";
import { ROLE_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { UserAvatar } from "@/components/common/UserAvatar";
import { userInitials } from "@/lib/person";
import { FormField } from "@/components/common/FormField";

const inviteUrl = (token: string) => `${window.location.origin}/invite/${token}`;

interface Props {
  treeId: string;
  canManage: boolean;
}

export function MembersTab({ treeId, canManage }: Props) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<MemberRole>("viewer");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState<MemberRole>("viewer");
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; username: string } | null>(null);

  const lookupName = username.trim();
  const debouncedName = useDebouncedValue(lookupName, 350);
  const lookup = useQuery(userLookupQuery(debouncedName));
  const lookupLoading = lookupName.length >= 2 && (lookupName !== debouncedName || lookup.isFetching);
  const lookupResult = lookupName.length >= 2 ? lookup.data : undefined;

  const { data: members, isLoading } = useQuery(membersQuery(treeId));

  function resetDialog() {
    setUsername("");
    setRole("viewer");
  }

  const addMut = useTreeMutation(treeId, {
    mutationFn: () => addMember(treeId, { username, role }),
    onSuccess: () => {
      setDialogOpen(false);
      resetDialog();
    },
    successMessage: "Member added",
  });

  const updateMut = useTreeMutation(treeId, {
    mutationFn: ({ userId, newRole }: { userId: string; newRole: MemberRole }) =>
      updateMember(treeId, userId, newRole),
    successMessage: "Role updated",
  });

  const removeMut = useTreeMutation(treeId, {
    mutationFn: (userId: string) => removeMember(treeId, userId),
    successMessage: "Member removed",
  });

  const { data: invites } = useQuery({ ...invitesQuery(treeId), enabled: canManage });
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const createInviteMut = useTreeMutation(treeId, {
    mutationFn: () => createInvite(treeId, { role: inviteRole }),
    onSuccess: async (invite) => {
      const link = inviteUrl(invite.token);
      setInviteLink(link);
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied to clipboard");
    },
  });

  const revokeMut = useTreeMutation(treeId, {
    mutationFn: (inviteId: string) => revokeInvite(treeId, inviteId),
    onSuccess: () => setInviteLink(null),
    successMessage: "Invite revoked",
  });

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {members?.length ?? 0} member(s)
        </p>
        {canManage && <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetDialog(); }}>
          <DialogTrigger className="inline-flex items-center justify-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Invite Member
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite a Member</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMut.mutate();
              }}
              className="space-y-4"
            >
              <FormField label="Username">
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="Enter exact username…"
                />
                {lookupLoading && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <span className="animate-spin inline-block w-3 h-3 border border-current border-t-transparent rounded-full" />
                    Checking…
                  </p>
                )}
                {lookupResult && !lookupLoading && (
                  <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                    <UserAvatar
                      userId={lookupResult.id}
                      hasAvatar={lookupResult.has_avatar}
                      initials={userInitials(lookupResult.full_name, lookupResult.username)}
                      size={24}
                    />
                    <span className="font-medium">{lookupResult.username}</span>
                    {lookupResult.full_name && (
                      <span className="text-muted-foreground">({lookupResult.full_name})</span>
                    )}
                    <span>✓</span>
                  </div>
                )}
                {lookup.isError && !lookupLoading && lookupName.length >= 2 && (
                  <p className="text-xs text-destructive">User not found</p>
                )}
              </FormField>
              <FormField label="Role">
                <Select value={role} onValueChange={(v) => { if (v !== null) setRole(v); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">{ROLE_LABELS.viewer}</SelectItem>
                    <SelectItem value="editor">{ROLE_LABELS.editor}</SelectItem>
                    <SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              {addMut.error && (
                <p className="text-sm text-destructive">
                  {getErrorMessage(addMut.error)}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={addMut.isPending}>
                {addMut.isPending ? "Inviting..." : "Invite"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>}
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Username</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="w-32">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members?.map((member) => (
              <TableRow key={member.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <UserAvatar
                      userId={member.user_id}
                      hasAvatar={member.has_avatar}
                      initials={userInitials(null, member.username)}
                      size={28}
                    />
                    <span>{member.username || member.user_id.slice(0, 8)}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={member.role === "owner" ? "default" : "secondary"}>{member.role === "owner" ? "Owner" : member.role}</Badge>
                </TableCell>
                <TableCell>
                  {member.role === "owner" || !canManage ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Select
                        value={member.role}
                        onValueChange={(newRole) => {
                          if (newRole !== null) updateMut.mutate({ userId: member.user_id, newRole });
                        }}
                      >
                        <SelectTrigger aria-label={`Role of ${member.username ?? "member"}`} className="w-28 h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="viewer">Viewer</SelectItem>
                          <SelectItem value="editor">Editor</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={removeMut.isPending}
                        onClick={() => setRemoveTarget({
                          userId: member.user_id,
                          username: member.username || member.user_id.slice(0, 8),
                        })}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {members?.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                  No members yet. Invite family members to collaborate.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Invite link generator */}
      {canManage && <div className="border-t pt-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Invite via link</p>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={inviteRole} onValueChange={(v) => { if (v !== null) setInviteRole(v); }}>
            <SelectTrigger aria-label="Role for the invited person" className="w-32 h-8"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="viewer">Viewer</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" disabled={createInviteMut.isPending} onClick={() => createInviteMut.mutate()}>
            Generate link
          </Button>
        </div>
        {inviteLink && (
          <div className="flex items-center gap-2">
            <Input value={inviteLink} readOnly className="h-8 text-xs font-mono" onClick={e => (e.target as HTMLInputElement).select()} />
            <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(inviteLink); toast.success("Copied"); }}>Copy</Button>
          </div>
        )}
        {(invites ?? []).length > 0 && (
          <ul className="space-y-1.5 pt-1">
            {invites?.map(invite => (
              <li key={invite.id} className="flex items-center gap-2 text-sm">
                <Badge variant="secondary" className="capitalize">{invite.role}</Badge>
                <span className="text-xs text-muted-foreground flex-1">
                  Unused, expires {new Date(invite.expires_at).toLocaleDateString()}
                </span>
                <Button size="sm" variant="ghost" onClick={() => setInviteLink(inviteUrl(invite.token))}>Show link</Button>
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={revokeMut.isPending} onClick={() => setRevokeId(invite.id)}>Revoke</Button>
              </li>
            ))}
          </ul>
        )}
      </div>}

      <ConfirmDialog
        open={!!revokeId}
        onClose={() => setRevokeId(null)}
        onConfirm={() => { if (revokeId) revokeMut.mutate(revokeId); }}
        title="Revoke invite?"
        message="The link will stop working."
        confirmLabel="Revoke"
        isPending={revokeMut.isPending}
      />
      <ConfirmDialog
        open={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => { if (removeTarget) removeMut.mutate(removeTarget.userId); }}
        title={`Remove ${removeTarget?.username}?`}
        message="They will lose access to this tree immediately. You can re-invite them later."
        confirmLabel="Remove member"
        destructive
        isPending={removeMut.isPending}
      />
    </div>
  );
}
