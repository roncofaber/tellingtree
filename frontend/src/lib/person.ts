export function getFullName(p: { given_name?: string | null; family_name?: string | null }): string {
  return [p.given_name, p.family_name].filter(Boolean).join(" ") || "Unnamed";
}

export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Name for sorting and for finding people with the same name. Empty for people without a name. */
export function nameKey(p: { given_name?: string | null; family_name?: string | null }): string {
  return normalizeText([p.given_name, p.family_name].filter(Boolean).join(" "));
}

/** Whether a search text is part of the person's name, nickname or maiden name, ignoring case and accents. */
export function matchesName(
  p: { given_name?: string | null; family_name?: string | null; nickname?: string | null; maiden_name?: string | null },
  query: string,
): boolean {
  return normalizeText([p.given_name, p.family_name, p.nickname, p.maiden_name].filter(Boolean).join(" ")).includes(normalizeText(query.trim()));
}

export function getInitials(p: { given_name?: string | null; family_name?: string | null }): string {
  return ((p.given_name?.[0] ?? "") + (p.family_name?.[0] ?? "")).toUpperCase() || "?";
}

export function genderColor(g: string | null | undefined): string {
  if (g === "male"   || g === "m") return "bg-blue-500";
  if (g === "female" || g === "f") return "bg-rose-500";
  if (g === "other"  || g === "o") return "bg-amber-500";
  return "bg-slate-400";
}

export function userInitials(fullName?: string | null, username?: string | null): string {
  return (
    fullName?.split(" ").map(w => w[0]).join("").slice(0, 2) ||
    username?.slice(0, 2) ||
    "?"
  ).toUpperCase();
}
