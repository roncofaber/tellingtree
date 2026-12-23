import type { RelativeKind } from "@/components/common/AddPersonDialog";
import type { Relationship } from "@/types/relationship";

type RelationshipGroup = "parents" | "spouses" | "partners" | "children" | "other";

export const RELATIONSHIP_GROUPS: { key: RelationshipGroup; label: string }[] = [
  { key: "parents",  label: "Parents"  },
  { key: "spouses",  label: "Spouses"  },
  { key: "partners", label: "Partners" },
  { key: "children", label: "Children" },
  { key: "other",    label: "Other"    },
];

export const RELATIVE_KINDS: RelativeKind[] = ["parent", "child", "sibling", "spouse"];

/** Sort a person's relationships by what the other person is to them, keeping one of each pair stored in both directions. */
export function groupRelationships(rels: Relationship[], personId: string): Record<RelationshipGroup, Relationship[]> {
  const g: Record<RelationshipGroup, Relationship[]> = { parents: [], spouses: [], partners: [], children: [], other: [] };
  const seen = new Set<string>();

  for (const rel of rels) {
    const otherId = rel.person_a_id === personId ? rel.person_b_id : rel.person_a_id;

    if (rel.relationship_type === "parent" || rel.relationship_type === "child") {
      const key = `parent:${[personId, otherId].sort().join(":")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const personIsParent =
        (rel.relationship_type === "parent" && rel.person_a_id === personId) ||
        (rel.relationship_type === "child"  && rel.person_b_id === personId);
      (personIsParent ? g.children : g.parents).push(rel);
    } else if (rel.relationship_type === "spouse") {
      const key = `spouse:${[personId, otherId].sort().join(":")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      g.spouses.push(rel);
    } else if (rel.relationship_type === "partner") {
      const key = `partner:${[personId, otherId].sort().join(":")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      g.partners.push(rel);
    } else {
      const key = `${rel.relationship_type}:${[personId, otherId].sort().join(":")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      g.other.push(rel);
    }
  }
  return g;
}
