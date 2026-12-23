import type { PersonSummary } from "@/types/person";
import type { Relationship } from "@/types/relationship";

/** family-chart never terminates if someone is their own ancestor, so drop the links that close a loop. */
function breakParentCycles(parentOf: Map<string, Set<string>>, childOf: Map<string, Set<string>>) {
  const done = new Set<string>();
  for (const start of [...parentOf.keys()]) {
    if (done.has(start)) continue;
    const path = new Set([start]);
    const stack = [{ id: start, parents: [...(parentOf.get(start) ?? [])] }];
    while (stack.length > 0) {
      const { id, parents } = stack[stack.length - 1];
      const parent = parents.pop();
      if (parent === undefined) {
        stack.pop();
        path.delete(id);
        done.add(id);
      } else if (path.has(parent)) {
        parentOf.get(id)?.delete(parent);
        childOf.get(parent)?.delete(id);
      } else if (!done.has(parent)) {
        path.add(parent);
        stack.push({ id: parent, parents: [...(parentOf.get(parent) ?? [])] });
      }
    }
  }
}

function indexRelationships(relationships: Relationship[]) {
  const parentOf = new Map<string, Set<string>>();
  const childOf = new Map<string, Set<string>>();
  const spouseOf = new Map<string, Set<string>>();

  for (const r of relationships) {
    if (r.relationship_type === "parent") {
      // A is parent of B
      if (!parentOf.has(r.person_b_id)) parentOf.set(r.person_b_id, new Set());
      parentOf.get(r.person_b_id)!.add(r.person_a_id);
      if (!childOf.has(r.person_a_id)) childOf.set(r.person_a_id, new Set());
      childOf.get(r.person_a_id)!.add(r.person_b_id);
    } else if (r.relationship_type === "child") {
      // A is child of B (inverse of parent)
      if (!parentOf.has(r.person_a_id)) parentOf.set(r.person_a_id, new Set());
      parentOf.get(r.person_a_id)!.add(r.person_b_id);
      if (!childOf.has(r.person_b_id)) childOf.set(r.person_b_id, new Set());
      childOf.get(r.person_b_id)!.add(r.person_a_id);
    } else if (r.relationship_type === "spouse" || r.relationship_type === "partner") {
      if (!spouseOf.has(r.person_a_id)) spouseOf.set(r.person_a_id, new Set());
      spouseOf.get(r.person_a_id)!.add(r.person_b_id);
      if (!spouseOf.has(r.person_b_id)) spouseOf.set(r.person_b_id, new Set());
      spouseOf.get(r.person_b_id)!.add(r.person_a_id);
    }
  }

  breakParentCycles(parentOf, childOf);
  return { parentOf, childOf, spouseOf };
}

export function toFamilyChartData(persons: PersonSummary[], relationships: Relationship[]) {
  const { parentOf, childOf, spouseOf } = indexRelationships(relationships);
  const personIds = new Set(persons.map(p => p.id));

  return persons.map((p) => {
    const rawYear = p.birth_date?.slice(0, 4);
    const deathYear = p.death_date?.slice(0, 4);
    const yearLabel = rawYear
      ? deathYear ? `${rawYear}–${deathYear}` : `b. ${rawYear}`
      : deathYear ? `d. ${deathYear}` : "";

    return {
      id: p.id,
      data: {
        gender: (p.gender === "female" || p.gender === "f") ? "F" as const : "M" as const,
        "first name": p.given_name ?? "",
        "last name": p.family_name ?? "",
        nickname: p.nickname ?? "",
        birthday: yearLabel,
        _gender: p.gender ?? "unknown",
        _avatarId: p.profile_picture_id ?? "",
      },
      rels: {
        parents:  [...new Set(parentOf.get(p.id) ?? [])].filter(id => personIds.has(id)),
        children: [...new Set(childOf.get(p.id) ?? [])].filter(id => personIds.has(id)),
        spouses:  [...(spouseOf.get(p.id) ?? [])].filter(id => personIds.has(id)),
      },
    };
  });
}

export function buildPedigreeData(
  persons: PersonSummary[],
  relationships: Relationship[],
  rootId: string,
  maxDepth?: number,
): { persons: PersonSummary[]; relationships: Relationship[] } {
  const { parentOf } = indexRelationships(relationships);

  const included = new Set<string>();
  const queue: { id: string; d: number }[] = [{ id: rootId, d: 0 }];
  while (queue.length > 0) {
    const { id, d } = queue.shift()!;
    if (included.has(id)) continue;
    included.add(id);
    if (maxDepth !== undefined && maxDepth > 0 && d >= maxDepth) continue;
    for (const pid of parentOf.get(id) ?? []) queue.push({ id: pid, d: d + 1 });
  }

  const personMap = new Map(persons.map(p => [p.id, p]));
  return {
    persons: [...included].map(id => personMap.get(id)).filter(Boolean) as PersonSummary[],
    relationships: relationships.filter(r =>
      included.has(r.person_a_id) && included.has(r.person_b_id)
    ),
  };
}

export type FamilyChartData = ReturnType<typeof toFamilyChartData>;

export function findDefaultRoot(persons: PersonSummary[], relationships: Relationship[]): string {
  const hasParents = new Set(
    relationships.filter((r) => r.relationship_type === "parent").map((r) => r.person_b_id)
  );
  return (persons.find((p) => !hasParents.has(p.id)) ?? persons[0]).id;
}
