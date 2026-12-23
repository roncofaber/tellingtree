import { useState } from "react";
import { mergePersons } from "@/api/persons";
import { PersonPicker } from "@/components/common/PersonPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { getFullName } from "@/lib/person";
import type { PersonSummary } from "@/types/person";

interface Props {
  treeId: string;
  person: PersonSummary;
  persons: PersonSummary[];
  onClose: () => void;
}

function MergeForm({ treeId, person, persons, onClose }: Props) {
  const [targetId, setTargetId] = useState<string | null>(null);
  const target = persons.find(p => p.id === targetId);

  const mergeMut = useTreeMutation(treeId, {
    mutationFn: () => {
      if (!targetId) throw new Error("No target");
      return mergePersons(treeId, person.id, targetId);
    },
    onSuccess: onClose,
    successMessage: "Persons merged",
  });

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Keep <span className="font-medium text-foreground">{getFullName(person)}</span> and merge data from another person into them. The other person will be removed.
      </p>
      <div className="space-y-3">
        <PersonPicker
          persons={persons.filter(p => p.id !== person.id)}
          value={targetId}
          onSelect={p => setTargetId(p?.id ?? null)}
          placeholder="Search for duplicate…"
          autoFocus
        />
        {target && (
          <div className="rounded-lg border bg-muted/50 p-3 text-sm space-y-1">
            <p>Merge <span className="font-semibold">{getFullName(target)}</span> into <span className="font-semibold">{getFullName(person)}</span></p>
            <p className="text-xs text-muted-foreground">All relationships, stories, and media from {getFullName(target)} will be transferred and they will be deleted. This cannot be undone.</p>
          </div>
        )}
        <Button
          className="w-full"
          variant="destructive"
          disabled={!targetId || mergeMut.isPending}
          onClick={() => mergeMut.mutate()}
        >
          {mergeMut.isPending ? "Merging…" : "Confirm merge"}
        </Button>
      </div>
    </>
  );
}

export function MergePersonDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) props.onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Merge with another person</DialogTitle></DialogHeader>
        <MergeForm {...props} />
      </DialogContent>
    </Dialog>
  );
}
