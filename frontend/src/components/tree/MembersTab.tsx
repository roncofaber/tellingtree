import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listMembers, addMember, updateMember, removeMember } from "@/api/trees";
import { createInvite, listInvites, revokeInvite } from "@/api/invites";
import { lookupUser } from "@/api/users";
import type { UserLookup } from "@/api/users";
import { queryKeys } from "@/lib/queryKeys";
import { ROLE_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { UserAvatar, userInitials } from "@/components/common/UserAvatar";

const inviteUrl = (token: string) => `${window.location.origin}/invite/${token}`;

interface Props {
  treeId: string;
  canManage: boolean;
}

export function MembersTab({ treeId, canManage }: Props) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("viewer");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState("viewer");
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; username: string } | null>(null);

  // Debounced username lookup
  const [lookupResult, setLookupResult] = useState<UserLookup | null>(null);
  const [lookupError, setLookupError] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = username.trim();
    if (q.length < 2) {
      setLookupResult(null);
      setLookupError(false);
      setLookupLoading(false);
      return;
    }
    setLookupLoading(true);
    setLookupResult(null);
    setLookupError(false);
    let cancelled = false;
    debounceRef.current = setTimeout(async () => {
      try {
        const result = await lookupUser(q);
        if (!cancelled) { setLookupResult(result); setLookupError(false); }
      } catch {
        if (!cancelled) { setLookupResult(null); setLookupError(true); }
      } finally {
        if (!cancelled) setLookupLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [username]);

  const { data: members, isLoading } = useQuery({
    queryKey: queryKeys.trees.members(treeId),
    queryFn: () => listMembers(treeId),
  });

  function resetDialog() {
    setUsername("");
    setRole("viewer");
    setLookupResult(null);
    setLookupError(false);
    setLookupLoading(false);
  }

  const addMut = useMutation({
    mutationFn: () => addMember(treeId, { username, role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trees.members(treeId) });
      setDialogOpen(false);
      resetDialog();
      toast.success("Member added");
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Failed to add member");
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ userId, newRole }: { userId: string; newRole: string }) =>
      updateMember(treeId, userId, newRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trees.members(treeId) });
      toast.success("Role updated");
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Failed to update role");
    },
  });

  const removeMut = useMutation({
    mutationFn: (userId: string) => removeMember(treeId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trees.members(treeId) });
      toast.success("Member removed");
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Failed to remove member");
    },
  });

  const { data: invites } = useQuery({
    queryKey: queryKeys.trees.invites(treeId),
    queryFn: () => listInvites(treeId),
    enabled: canManage,
  });
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const revokeMut = useMutation({
    mutationFn: (inviteId: string) => revokeInvite(treeId, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trees.invites(treeId) });
      setInviteLink(null);
      toast.success("Invite revoked");
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Failed to revoke invite");
    },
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
              <div className="space-y-2">
                <Label>Username</Label>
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
                {lookupError && !lookupLoading && username.trim().length >= 2 && (
                  <p className="text-xs text-destructive">User not found</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={role} onValueChange={(v) => { if (v !== null) setRole(v); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">{ROLE_LABELS.viewer}</SelectItem>
                    <SelectItem value="editor">{ROLE_LABELS.editor}</SelectItem>
                    <SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {addMut.error && (
                <p className="text-sm text-destructive">
                  {addMut.error instanceof Error ? addMut.error.message : "Failed"}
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
                        <SelectTrigger className="w-28 h-8">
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
            <SelectTrigger className="w-32 h-8"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="viewer">Viewer</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={async () => {
            try {
              const invite = await createInvite(treeId, { role: inviteRole });
              queryClient.invalidateQueries({ queryKey: queryKeys.trees.invites(treeId) });
              const link = inviteUrl(invite.token);
              setInviteLink(link);
              await navigator.clipboard.writeText(link);
              toast.success("Invite link copied to clipboard");
            } catch (e) { toast.error(e instanceof Error ? e.message : "Failed to generate invite link"); }
          }}>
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
