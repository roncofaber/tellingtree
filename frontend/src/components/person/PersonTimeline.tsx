import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SectionCard } from "@/components/common/SectionCard";
import { formatFlexDate } from "@/lib/dates";
import { placeQuery } from "@/lib/queries";
import type { Person } from "@/types/person";
import type { Story } from "@/types/story";

interface TimelineItem {
  date: string | null;
  sortKey: string;
  type: "birth" | "death" | "story";
  label: string;
  sublabel?: string;
  storyId?: string;
}

const DOT_COLORS = { birth: "bg-emerald-500", death: "bg-muted-foreground", story: "bg-primary" };

export function PersonTimeline({ person, stories, treeSlug }: { person: Person; stories: Story[]; treeSlug: string }) {
  const { data: birthPlace } = useQuery(placeQuery(person.birth_place_id));
  const { data: deathPlace } = useQuery(placeQuery(person.death_place_id));
  const birthFmt = formatFlexDate(person.birth_date, person.birth_date_qualifier, person.birth_date_2, person.birth_date_original, person.birth_date_precision, person.birth_date_2_precision);
  const deathFmt = formatFlexDate(person.death_date, person.death_date_qualifier, person.death_date_2, person.death_date_original, person.death_date_precision, person.death_date_2_precision);

  const items: TimelineItem[] = [];

  if (person.birth_date || person.birth_location || person.birth_place_id) {
    const loc = birthPlace?.display_name ?? person.birth_location;
    items.push({ date: birthFmt, sortKey: person.birth_date ?? "0000", type: "birth", label: "Born", sublabel: loc ?? undefined });
  }

  for (const s of stories) {
    items.push({
      date: s.event_date ? formatFlexDate(s.event_date, null, null, null) : null,
      sortKey: s.event_date ?? "5000",
      type: "story",
      label: s.title,
      sublabel: s.event_location ?? undefined,
      storyId: s.id,
    });
  }

  if (person.death_date || person.death_location || person.death_place_id || person.is_living === false) {
    const loc = deathPlace?.display_name ?? person.death_location;
    const dateLabel = deathFmt || (person.is_living === false && !person.death_date ? "Unknown" : null);
    items.push({ date: dateLabel, sortKey: person.death_date ?? "9999", type: "death", label: "Died", sublabel: loc ?? undefined });
  }

  if (items.length === 0) return null;
  items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  return (
    <SectionCard title="Timeline">
      <div className="relative pl-6">
        <div className="relative">
          {items.map((item, i) => (
            <div key={i} className={`relative flex gap-3 items-start ${i < items.length - 1 ? "pb-4" : ""}`}>
              {/* Connector line to next item, drawn behind the dot via z-index */}
              {i < items.length - 1 && (
                <div className="absolute w-[2px] bg-border rounded-full" style={{ left: "-17px", top: "11px", bottom: "-10px" }} />
              )}
              {/* Dot */}
              <div className={`absolute top-[6px] w-[9px] h-[9px] rounded-full border-2 border-background ${DOT_COLORS[item.type]} z-[1]`} style={{ left: "-20.5px" }} />

              {/* Content */}
              <div className="min-w-0 flex-1">
                {item.storyId ? (
                  <Link to={`/trees/${treeSlug}/stories/${item.storyId}`} className="text-sm font-medium hover:text-primary hover:underline">
                    {item.label}
                  </Link>
                ) : (
                  <p className="text-sm font-medium">{item.label}</p>
                )}
                <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                  {item.date && <span>{item.date}</span>}
                  {item.sublabel && <span>{item.date ? "·" : ""} {item.sublabel}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SectionCard>
  );
}
