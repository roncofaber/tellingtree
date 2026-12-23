import { updatePerson } from "@/api/persons";

export interface PersonFieldLink { personId: string; field: "birth" | "death" }
export interface RawLocation { location: string; personIds: string[]; field: "birth" | "death"; links: PersonFieldLink[] }

/** Shorten a written location to what the geocoder finds best: no postal codes or repeats, two parts at most. */
export function toLocationQuery(raw: string): string {
  const parts = raw.split(",").map(p => p.trim()).filter(Boolean);
  if (parts.length <= 1) return raw.trim();
  const filtered = parts.filter(p => !/^\d{3,6}$/.test(p));
  if (!filtered.length) return raw.trim();
  const deduped = [filtered[0]];
  for (const p of filtered.slice(1)) {
    if (p.toLowerCase() !== deduped[deduped.length - 1].toLowerCase()) deduped.push(p);
  }
  return deduped.slice(0, 2).join(", ");
}

/** Link the people behind a raw location to a place, or unlink them with null. */
export function setPlace(treeId: string, links: PersonFieldLink[], placeId: string | null) {
  return Promise.all(links.map(({ personId, field }) =>
    updatePerson(treeId, personId, field === "birth" ? { birth_place_id: placeId } : { death_place_id: placeId })
  ));
}
