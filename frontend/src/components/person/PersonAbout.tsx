import { SectionCard } from "@/components/common/SectionCard";
import type { Person } from "@/types/person";

function InfoPair({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

export function PersonAbout({ person }: { person: Person }) {
  return (
    <>
      <SectionCard title="About">
        {(person.gender || person.occupation || person.nationalities?.length || person.education || person.is_living !== null) ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {person.gender     && <InfoPair label="Sex"         value={person.gender.charAt(0).toUpperCase() + person.gender.slice(1)} />}
            {person.occupation && <InfoPair label="Occupation"  value={person.occupation} />}
            {person.nationalities && person.nationalities.length > 0 && <InfoPair label="Nationality" value={person.nationalities.join(", ")} />}
            {person.education  && <InfoPair label="Education"   value={person.education} />}
            {person.is_living === true  && !person.death_date && <InfoPair label="Status" value="Living" />}
            {person.is_living === false && !person.death_date && <InfoPair label="Status" value="Deceased" />}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic">No details recorded yet.</p>
        )}
      </SectionCard>

      <SectionCard title="Biography">
        {person.bio
          ? <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">{person.bio}</p>
          : <p className="text-sm text-muted-foreground italic">No biography recorded yet.</p>
        }
      </SectionCard>
    </>
  );
}
