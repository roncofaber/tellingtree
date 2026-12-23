import { useMemo, useState } from "react";

import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { EMPTY_LIST } from "@/lib/constants";
import { personsQuery, relationshipsQuery } from "@/lib/queries";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { createRelationship, deleteRelationship, updateRelationship } from "@/api/relationships";
import type { Relationship } from "@/types/relationship";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger,
} from "@/components/ui/select";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { FlexDateInput } from "@/components/common/FlexDateInput";
import { NO_DATE, toFlexDate, type FlexDate } from "@/lib/dates";
import { usePagination } from "@/hooks/usePagination";
import { EditIcon, DeleteIcon } from "@/components/common/ActionIcons";
import { PersonPicker } from "@/components/common/PersonPicker";
import { Pagination } from "@/components/common/Pagination";
import { ScrollTable } from "@/components/common/ScrollTable";
import { getFullName, normalizeText } from "@/lib/person";
import { FormField, FormGroup } from "@/components/common/FormField";

interface Props {
  treeId: string;
}

const PRIMARY_TYPES = new Set(["parent", "spouse", "partner"]);
const TYPE_LABELS: Record<string, string> = { parent: "Parent", spouse: "Spouse", partner: "Partner" };
const ROMANTIC_TYPES = new Set(["spouse", "partner"]);

function EditRelDialog({ rel, treeId, onClose }: { rel: Relationship | null; treeId: string; onClose: () => void }) {
  const [relType,  setRelType]  = useState(rel?.relationship_type ?? "");
  const [start,    setStart]    = useState(() => toFlexDate(rel?.start_date ?? null, rel?.start_date_precision ?? null));
  const [end,      setEnd]      = useState(() => toFlexDate(rel?.end_date ?? null, rel?.end_date_precision ?? null));
  const mut = useTreeMutation(treeId, {
    mutationFn: () => updateRelationship(treeId, rel!.id, { relationship_type: relType||undefined, start_date: start.date || null, start_date_precision: start.date ? start.precision : null, end_date: end.date || null, end_date_precision: end.date ? end.precision : null }),
    onSuccess: () => onClose(),
    successMessage: "Relationship updated",
  });
  if (!rel) return null;
  return (
    <Dialog open={!!rel} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit Relationship</DialogTitle></DialogHeader>
        <form onSubmit={e => { e.preventDefault(); mut.mutate(); }} className="space-y-4">
          <FormField label="Type">
            <Select value={relType} onValueChange={v => { if (v !== null) setRelType(v); }}>
              <SelectTrigger className="w-full"><span className={relType ? undefined : "text-muted-foreground"}>{(TYPE_LABELS[relType] ?? relType) || "Select type"}</span></SelectTrigger>
              <SelectContent><SelectItem value="parent">Parent</SelectItem><SelectItem value="spouse">Spouse</SelectItem><SelectItem value="partner">Partner</SelectItem></SelectContent>
            </Select>
          </FormField>
          {ROMANTIC_TYPES.has(relType) && (
            <div className="space-y-3">
              <FormGroup label="Start Date" small className="space-y-2"><FlexDateInput {...start} onChange={(date, precision) => setStart({ date, precision })} /></FormGroup>
              <FormGroup label="End Date" small className="space-y-2"><FlexDateInput {...end} onChange={(date, precision) => setEnd({ date, precision })} /></FormGroup>
            </div>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={mut.isPending} className="flex-1">{mut.isPending ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RelationshipsTab({ treeId }: Props) {
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [editing,    setEditing]    = useState<Relationship | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [personA, setPersonA] = useState("");
  const [personB, setPersonB] = useState("");
  const [relType, setRelType] = useState("");
  const [startDate, setStartDate] = useState<FlexDate>(NO_DATE);
  const [endDate, setEndDate] = useState<FlexDate>(NO_DATE);

  const { data: rels, isLoading } = useQuery(relationshipsQuery(treeId));

  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));

  const [search, setSearch] = useState("");

  const personName = (id: string) => {
    const p = persons.find((p) => p.id === id);
    return p
      ? getFullName(p)
      : id.slice(0, 8);
  };

  const displayedRels = useMemo(() => {
    const q = normalizeText(search.trim());
    // Deduplicate: the API auto-creates inverse records (parent↔child, spouse↔spouse).
    // "child" records are always paired with a "parent" record — drop them first so
    // the dedup never has to guess which direction survives. Then collapse symmetric
    // spouse/partner pairs by sorted person IDs.
    const seen = new Set<string>();
    const deduped = (rels ?? [])
      .filter((r) => r.relationship_type !== "child")
      .filter((r) => {
        const key = `${r.relationship_type}:${[r.person_a_id, r.person_b_id].sort().join(":")}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    return deduped
      .filter((r) => PRIMARY_TYPES.has(r.relationship_type))
      .filter((r) => typeFilter === "all" || r.relationship_type === typeFilter)
      .filter((r) => !q || normalizeText(personName(r.person_a_id)).includes(q) || normalizeText(personName(r.person_b_id)).includes(q))
      .sort((a, b) => {
        const cmp = personName(a.person_a_id).localeCompare(personName(b.person_a_id));
        return cmp !== 0 ? cmp : personName(a.person_b_id).localeCompare(personName(b.person_b_id));
      });
  }, [rels, typeFilter, search, persons]); // eslint-disable-line

  const createMut = useTreeMutation(treeId, {
    mutationFn: () =>
      createRelationship(treeId, {
        person_a_id: personA,
        person_b_id: personB,
        relationship_type: relType,
        start_date: startDate.date || undefined,
        start_date_precision: startDate.date ? startDate.precision : undefined,
        end_date: endDate.date || undefined,
        end_date_precision: endDate.date ? endDate.precision : undefined,
      }),
    onSuccess: () => {
      setDialogOpen(false);
      setPersonA(""); setPersonB(""); setRelType("");
      setStartDate(NO_DATE); setEndDate(NO_DATE);
    },
    successMessage: "Relationship created",
  });

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: (relId: string) => deleteRelationship(treeId, relId),
    successMessage: "Relationship deleted",
  });

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isFormValid = personA && personB && personA !== personB && relType.length > 0;
  const { pageItems, ...paging } = usePagination(displayedRels, 50, `${typeFilter}|${search}`);

  const personLink = (id: string) => (
    <Link to={`/trees/${treeSlug}/people/${id}`} className="text-sm text-primary hover:underline font-medium">{personName(id)}</Link>
  );

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-between shrink-0">
        <div className="flex flex-wrap gap-2 items-center flex-1 min-w-0">
          <Input placeholder="Search by name…" value={search} onChange={e => setSearch(e.target.value)} className="h-8 w-full sm:w-48" />
          <Select value={typeFilter} onValueChange={v => { if (v !== null) setTypeFilter(v); }}>
            <SelectTrigger className="h-8 w-36"><span className="text-sm">{typeFilter === "all" ? "All types" : TYPE_LABELS[typeFilter] ?? typeFilter}</span></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="parent">Parent</SelectItem>
              <SelectItem value="spouse">Spouse</SelectItem>
              <SelectItem value="partner">Partner</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground whitespace-nowrap">{displayedRels.length} / {rels?.length ?? 0}</span>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button className="h-8 shrink-0" onClick={() => setDialogOpen(true)}>+ Add Relationship</Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add a Relationship</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isFormValid) createMut.mutate();
              }}
              className="space-y-4"
            >
              <FormField label="Person A">
                <PersonPicker persons={persons} value={personA || null} onSelect={p => setPersonA(p?.id ?? "")} placeholder="Select person" />
              </FormField>

              <FormField label="Relationship">
                <Select value={relType} onValueChange={(v) => { if (v !== null) setRelType(v); }}>
                  <SelectTrigger className="w-full">
                    <span className={relType ? undefined : "text-muted-foreground"}>
                      {relType
                        ? relType === "parent" ? "Parent (A is parent of B)"
                          : relType === "spouse" ? "Spouse (mutual)"
                          : "Partner (mutual)"
                        : "Select type"}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="parent">Parent (A is parent of B)</SelectItem>
                    <SelectItem value="spouse">Spouse (mutual)</SelectItem>
                    <SelectItem value="partner">Partner (mutual)</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              {ROMANTIC_TYPES.has(relType) && (
                <div className="space-y-3">
                  <FormGroup label="Start Date">
                    <FlexDateInput {...startDate} onChange={(date, precision) => setStartDate({ date, precision })} />
                  </FormGroup>
                  <FormGroup label={<>End Date <span className="text-muted-foreground text-xs">(if ended)</span></>}>
                    <FlexDateInput {...endDate} onChange={(date, precision) => setEndDate({ date, precision })} />
                  </FormGroup>
                </div>
              )}

              <FormField label="Person B">
                <PersonPicker persons={persons.filter(p => p.id !== personA)} value={personB || null} onSelect={p => setPersonB(p?.id ?? "")} placeholder="Select person" />
              </FormField>

              <Button type="submit" className="w-full" disabled={createMut.isPending || !isFormValid}>
                {createMut.isPending ? "Adding..." : "Add"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <ScrollTable
        items={pageItems}
        rowKey={rel => rel.id}
        emptyMessage="No relationships yet. Use the graph tab to add people in context."
        columns={[
          { header: "Person A", width: "w-[30%]", className: "truncate", cell: rel => personLink(rel.person_a_id) },
          {
            header: "Type", width: "w-[15%]", from: "sm", className: "text-sm",
            cell: rel => `${TYPE_LABELS[rel.relationship_type] ?? rel.relationship_type} ${rel.relationship_type === "parent" ? "→" : "↔"}`,
          },
          { header: "Person B", width: "w-[30%]", className: "truncate", cell: rel => personLink(rel.person_b_id) },
          {
            header: "Period", width: "w-[15%]", from: "md", className: "text-muted-foreground text-sm",
            cell: rel => rel.start_date || rel.end_date
              ? `${rel.start_date?.slice(0, 4) ?? "?"} – ${rel.end_date ? rel.end_date.slice(0, 4) : "present"}`
              : "—",
          },
          {
            header: "Actions", width: "w-[10%]",
            cell: rel => (
              <div className="flex gap-1.5">
                <EditIcon onClick={() => setEditing(rel)} />
                <DeleteIcon onClick={() => setConfirmDeleteId(rel.id)} disabled={deleteMut.isPending} />
              </div>
            ),
          },
        ]}
      />

      <Pagination {...paging} />

      <ConfirmDialog
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => { if (confirmDeleteId) deleteMut.mutate(confirmDeleteId); }}
        title="Delete relationship?"
        message="This relationship will be permanently removed."
        confirmLabel="Delete"
        isPending={deleteMut.isPending}
      />
      <EditRelDialog key={editing?.id} rel={editing} treeId={treeId} onClose={() => setEditing(null)} />
    </div>
  );
}
