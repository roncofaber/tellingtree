import { useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { deleteRelationship } from "@/api/relationships";
import { DeleteIcon, EditIcon } from "@/components/common/ActionIcons";
import { AddPersonDialog, type AddPersonRelationship } from "@/components/common/AddPersonDialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SectionCard } from "@/components/common/SectionCard";
import { EditRelationshipDialog } from "@/components/person/EditRelationshipDialog";
import { PersonAvatar } from "@/components/person/PersonAvatar";
import { Badge } from "@/components/ui/badge";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { useTreeRole } from "@/hooks/useTreeRole";
import { getFullName, getInitials } from "@/lib/person";
import { groupRelationships, RELATIONSHIP_GROUPS, RELATIVE_KINDS } from "@/lib/relationships";
import type { PersonSummary } from "@/types/person";
import type { Relationship } from "@/types/relationship";

function dateRange(rel: Relationship) {
  if (!rel.start_date && !rel.end_date) return null;
  return `${rel.start_date?.slice(0, 4) ?? "?"} – ${rel.end_date ? rel.end_date.slice(0, 4) : "present"}`;
}

export function PersonRelationships({ treeId, treeSlug, person, persons, relationships }: {
  treeId: string;
  treeSlug: string;
  person: PersonSummary;
  persons: PersonSummary[];
  relationships: Relationship[];
}) {
  const { canEdit } = useTreeRole();
  const [addRelative, setAddRelative] = useState<AddPersonRelationship | null>(null);
  const [editingRel, setEditingRel] = useState<Relationship | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteRelId, setDeleteRelId] = useState<string | null>(null);

  const deleteRelMut = useTreeMutation(treeId, {
    mutationFn: (relId: string) => deleteRelationship(treeId, relId),
    successMessage: "Relationship deleted",
  });

  const groups = groupRelationships(relationships, person.id);
  const sections = RELATIONSHIP_GROUPS.filter(({ key }) => groups[key].length > 0);

  return (
    <>
      <SectionCard
        title="Relationships"
        action={canEdit &&
          <div className="flex gap-1">
            {RELATIVE_KINDS.map(rel => (
              <button
                key={rel}
                onClick={() => setAddRelative({ anchorId: person.id, anchorName: getFullName(person), relation: rel })}
                className="flex items-center gap-1 text-[11px] px-2 py-1 rounded border hover:bg-muted transition-colors text-muted-foreground"
                title={`Add ${rel}`}
              >
                <UserPlus className="h-3 w-3" />
                {rel.charAt(0).toUpperCase() + rel.slice(1)}
              </button>
            ))}
          </div>
        }
      >
        {sections.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No relationships recorded yet.</p>
        ) : (
          <div className="space-y-5">
            {sections.map(({ key, label }) => (
              <div key={key}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{label}</p>
                <div className="space-y-1.5">
                  {groups[key].map((rel) => {
                    const otherId = rel.person_a_id === person.id ? rel.person_b_id : rel.person_a_id;
                    const other = persons.find(p => p.id === otherId);
                    const years = dateRange(rel);
                    return (
                      <div key={rel.id} className="flex items-center gap-2">
                        {key === "other" && (
                          <Badge variant="secondary" className="text-xs shrink-0">{rel.relationship_type}</Badge>
                        )}
                        <Link to={`/trees/${treeSlug}/people/${otherId}`} className="flex items-center gap-2 group min-w-0 flex-1">
                          <PersonAvatar initials={other ? getInitials(other) : "?"} size={28} />
                          <span className="text-sm font-medium group-hover:text-primary group-hover:underline truncate">{other ? getFullName(other) : "Unknown"}</span>
                        </Link>
                        {years && <span className="text-xs text-muted-foreground shrink-0">{years}</span>}
                        {canEdit && <div className="flex gap-1 shrink-0 ml-auto">
                          <EditIcon onClick={() => { setEditingRel(rel); setEditOpen(true); }} />
                          <DeleteIcon onClick={() => setDeleteRelId(rel.id)} disabled={deleteRelMut.isPending} />
                        </div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <AddPersonDialog
        open={!!addRelative}
        treeId={treeId}
        relationship={addRelative}
        onClose={() => setAddRelative(null)}
      />
      <ConfirmDialog
        open={!!deleteRelId}
        onClose={() => setDeleteRelId(null)}
        onConfirm={() => { if (deleteRelId) deleteRelMut.mutate(deleteRelId); }}
        title="Delete relationship?"
        message="Both people stay in the tree. This cannot be undone."
        isPending={deleteRelMut.isPending}
      />
      <EditRelationshipDialog
        open={editOpen}
        treeId={treeId}
        relationship={editingRel}
        onClose={() => setEditOpen(false)}
      />
    </>
  );
}
