import { useState } from "react";
import { updateRelationship } from "@/api/relationships";
import { FlexDateInput } from "@/components/common/FlexDateInput";
import { FormField, FormGroup } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { type FlexDate, NO_DATE, toFlexDate } from "@/lib/dates";
import type { Relationship } from "@/types/relationship";

function RelationshipForm({ treeId, relationship, onClose }: { treeId: string; relationship: Relationship; onClose: () => void }) {
  const [type, setType] = useState(relationship.relationship_type);
  const [start, setStart] = useState<FlexDate>(toFlexDate(relationship.start_date, relationship.start_date_precision));
  const [end, setEnd] = useState<FlexDate>(toFlexDate(relationship.end_date, relationship.end_date_precision));
  const [ended, setEnded] = useState(!!relationship.end_date);

  const updateMut = useTreeMutation(treeId, {
    mutationFn: () => updateRelationship(treeId, relationship.id, {
      relationship_type: type,
      start_date: start.date || null, start_date_precision: start.date ? start.precision : null,
      end_date: end.date || null, end_date_precision: end.date ? end.precision : null,
    }),
    onSuccess: onClose,
    successMessage: "Relationship updated",
  });

  return (
    <form onSubmit={e => { e.preventDefault(); updateMut.mutate(); }} className="space-y-4">
      <FormField label="Type" small className="space-y-2">
        <Select value={type} onValueChange={v => { if (v !== null) setType(v); }}>
          <SelectTrigger className="w-full"><span>{type || "Select type"}</span></SelectTrigger>
          <SelectContent>
            <SelectItem value="parent">Parent</SelectItem>
            <SelectItem value="spouse">Spouse</SelectItem>
            <SelectItem value="partner">Partner</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      {(type === "spouse" || type === "partner") && (
        <div className="space-y-3">
          <FormGroup label="Start Date" small><FlexDateInput {...start} onChange={(date, precision) => setStart({ date, precision })} /></FormGroup>
          <div className="space-y-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={ended}
                onChange={e => { setEnded(e.target.checked); if (!e.target.checked) setEnd(NO_DATE); }}
                className="rounded"
              />
              <span className="text-xs font-medium">Ended</span>
            </label>
          </div>
          {ended && (
            <FormGroup label="End Date" small><FlexDateInput {...end} onChange={(date, precision) => setEnd({ date, precision })} /></FormGroup>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={updateMut.isPending} className="flex-1">{updateMut.isPending ? "Saving…" : "Save"}</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

export function EditRelationshipDialog({ open, treeId, relationship, onClose }: {
  open: boolean;
  treeId: string;
  relationship: Relationship | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit Relationship</DialogTitle></DialogHeader>
        {relationship && <RelationshipForm key={relationship.id} treeId={treeId} relationship={relationship} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
