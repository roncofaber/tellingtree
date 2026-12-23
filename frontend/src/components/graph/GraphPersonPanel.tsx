import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Briefcase, Calendar, MapPin, UserPlus, X } from "lucide-react";
import type { AddPersonRelationship } from "@/components/common/AddPersonDialog";
import { AuthImage } from "@/components/common/AuthImage";
import { Button } from "@/components/ui/button";
import { useTreeRole } from "@/hooks/useTreeRole";
import { EMPTY_LIST } from "@/lib/constants";
import { formatFlexDate } from "@/lib/dates";
import { genderColor, getFullName, getInitials } from "@/lib/person";
import { personQuery, storiesQuery } from "@/lib/queries";
import { groupRelationships, RELATIONSHIP_GROUPS, RELATIVE_KINDS } from "@/lib/relationships";
import type { PersonSummary } from "@/types/person";
import type { Relationship } from "@/types/relationship";

export function GraphPersonPanel({
  person, persons, relationships, placeById, treeId, treeSlug,
  onSelect, onRecenter, onAddRelative, onClose,
}: {
  person: PersonSummary;
  persons: PersonSummary[];
  relationships: Relationship[];
  placeById: Map<string, string>;
  treeId: string;
  treeSlug: string;
  onSelect: (id: string) => void;
  onRecenter: (id: string) => void;
  onAddRelative: (state: AddPersonRelationship) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { canEdit } = useTreeRole();
  const [bioExpanded, setBioExpanded] = useState(false);

  const p = person;
  const name = getFullName(p);
  const initials = getInitials(p);
  const accent = genderColor(p.gender ?? "unknown");
  const birthFmt = formatFlexDate(p.birth_date, p.birth_date_qualifier, p.birth_date_2, p.birth_date_original, p.birth_date_precision, p.birth_date_2_precision);
  const deathFmt = formatFlexDate(p.death_date, p.death_date_qualifier, p.death_date_2, p.death_date_original, p.death_date_precision, p.death_date_2_precision);
  const birthLoc = (p.birth_place_id && placeById.get(p.birth_place_id)) || p.birth_location;
  const deathLoc = (p.death_place_id && placeById.get(p.death_place_id)) || p.death_location;

  const personIds = new Set(persons.map(pp => pp.id));
  const personRels = relationships.filter(r => {
    if (r.person_a_id !== p.id && r.person_b_id !== p.id) return false;
    const otherId = r.person_a_id === p.id ? r.person_b_id : r.person_a_id;
    return personIds.has(otherId);
  });
  const groups = groupRelationships(personRels, p.id);

  const { data: full } = useQuery(personQuery(treeId, p.id));
  const { data: stories = EMPTY_LIST } = useQuery(storiesQuery(treeId, { person_id: p.id }));

  return (
    <div className="absolute top-0 right-0 z-20 h-full w-[380px] max-w-[90vw] bg-background border-l shadow-xl overflow-y-auto">
      {/* Close button */}
      <button onClick={onClose} aria-label="Close" className="absolute top-3 right-3 z-10 p-1 rounded-md hover:bg-muted transition-colors">
        <X className="h-4 w-4 text-muted-foreground" />
      </button>

      <div className="p-5 space-y-5">
        {/* Header */}
        <div className="flex items-start gap-3">
          {p.profile_picture_id ? (
            <AuthImage treeId={treeId} mediaId={p.profile_picture_id} alt={name} className="w-12 h-12 rounded-full object-cover shrink-0" />
          ) : (
            <div className={`${accent} w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0`}>
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Link to={`/trees/${treeSlug}/people/${p.id}`} className="text-lg font-bold leading-tight truncate block hover:text-primary hover:underline">{name}</Link>
            {p.maiden_name && <p className="text-sm text-muted-foreground">(née {p.maiden_name})</p>}
            {p.nickname && <p className="text-sm text-muted-foreground italic">"{p.nickname}"</p>}
          </div>
        </div>

        {/* Life Events */}
        {(birthFmt || birthLoc || deathFmt || deathLoc) && (
          <div className="space-y-2">
            {(birthFmt || birthLoc) && (
              <div className="flex items-start gap-2 text-sm">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Born</span>
                  {birthFmt && <p>{birthFmt}</p>}
                  {birthLoc && <p className="text-muted-foreground text-xs">{birthLoc}</p>}
                </div>
              </div>
            )}
            {(deathFmt || deathLoc) && (
              <div className="flex items-start gap-2 text-sm">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Died</span>
                  {deathFmt && <p>{deathFmt}</p>}
                  {deathLoc && <p className="text-muted-foreground text-xs">{deathLoc}</p>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* About */}
        {(p.gender || p.occupation || p.nationalities?.length || full?.education) && (
          <div className="space-y-1.5 text-sm">
            {p.occupation && (
              <div className="flex items-center gap-2">
                <Briefcase className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>{p.occupation}</span>
              </div>
            )}
            {p.nationalities?.length ? (
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>{p.nationalities.join(", ")}</span>
              </div>
            ) : null}
            {full?.education && (
              <div className="flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-xs">{full?.education}</span>
              </div>
            )}
          </div>
        )}

        {/* Bio */}
        {full?.bio && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Bio</p>
            <p className={`text-sm whitespace-pre-wrap ${bioExpanded ? "" : "line-clamp-4"}`}>{full.bio}</p>
            {full.bio.length > 200 && (
              <button className="text-xs text-primary hover:underline mt-1" onClick={() => setBioExpanded(e => !e)}>
                {bioExpanded ? "Show less" : "Show more"}
              </button>
            )}
          </div>
        )}

        {/* Relationships */}
        {personRels.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Relationships</p>
            {RELATIONSHIP_GROUPS.map(({ key, label }) => {
              const rels = groups[key];
              if (!rels.length) return null;
              return (
                <div key={key}>
                  <p className="text-[11px] font-medium text-muted-foreground mb-1">{label}</p>
                  <div className="space-y-0.5">
                    {rels.map(r => {
                      const otherId = r.person_a_id === p.id ? r.person_b_id : r.person_a_id;
                      const other = persons.find(pp => pp.id === otherId);
                      const otherName = other ? getFullName(other) : "Unknown";
                      return (
                        <button key={r.id} className="flex items-center gap-2 text-sm text-primary hover:underline truncate text-left w-full py-0.5" onClick={() => onSelect(otherId)}>
                          {otherName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Stories */}
        {stories.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Stories</p>
            <div className="space-y-1">
              {stories.map(s => (
                <button
                  key={s.id}
                  className="flex items-center justify-between w-full text-left text-sm hover:bg-muted rounded-md px-2 py-1 transition-colors"
                  onClick={() => navigate(`/trees/${treeSlug}/stories/${s.id}`)}
                >
                  <span className="truncate font-medium">{s.title}</span>
                  {s.event_date && <span className="text-xs text-muted-foreground ml-2 shrink-0">{s.event_date.slice(0, 4)}</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Add relative shortcuts */}
        {canEdit && <div className="border-t pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Add relative</p>
          <div className="grid grid-cols-2 gap-1.5">
            {RELATIVE_KINDS.map(rel => (
              <button
                key={rel}
                className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border hover:bg-muted transition-colors"
                onClick={() => onAddRelative({ anchorId: p.id, anchorName: name, relation: rel })}
              >
                <UserPlus className="h-3 w-3 text-muted-foreground" />
                {rel.charAt(0).toUpperCase() + rel.slice(1)}
              </button>
            ))}
          </div>
        </div>}

        {/* Actions */}
        <div className="flex flex-col gap-2 border-t pt-3">
          <Button size="sm" onClick={() => navigate(`/trees/${treeSlug}/people/${p.id}`)}>
            Open full profile
          </Button>
          <Button size="sm" variant="outline" onClick={() => onRecenter(p.id)}>
            Center tree on this person
          </Button>
        </div>
      </div>
    </div>
  );
}
