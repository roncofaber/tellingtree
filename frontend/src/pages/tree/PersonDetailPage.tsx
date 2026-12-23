import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ErrorMessage } from "@/components/common/ErrorMessage";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { PageHeader } from "@/components/common/PageHeader";
import { PersonAbout } from "@/components/person/PersonAbout";
import { PersonEditForm } from "@/components/person/PersonEditForm";
import { PersonHeader } from "@/components/person/PersonHeader";
import { PersonPhotos } from "@/components/person/PersonPhotos";
import { PersonRelationships } from "@/components/person/PersonRelationships";
import { PersonTimeline } from "@/components/person/PersonTimeline";
import { EMPTY_LIST } from "@/lib/constants";
import { getFullName } from "@/lib/person";
import { personQuery, personRelationshipsQuery, personsQuery, storiesQuery, treeQuery } from "@/lib/queries";

export function PersonDetailPage() {
  const { treeSlug, personId } = useParams<{ treeSlug: string; personId: string }>();
  const [editing, setEditing] = useState(false);

  const { data: tree } = useQuery(treeQuery(treeSlug));
  const treeId = tree?.id;
  const { data: person, isLoading, error } = useQuery(personQuery(treeId, personId));
  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));
  const { data: relationships = EMPTY_LIST } = useQuery(personRelationshipsQuery(treeId, personId));
  const { data: stories = EMPTY_LIST } = useQuery(storiesQuery(treeId, { person_id: personId }));

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message="Person not found" />;
  if (!tree || !person) return null;

  if (editing) return <PersonEditForm treeId={tree.id} person={person} onClose={() => setEditing(false)} />;

  const base = `/trees/${tree.slug}`;
  return (
    <div className="h-full overflow-auto">
      <div className="space-y-5 max-w-5xl mx-auto w-full">
        <PageHeader items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: tree.name,   href: base },
          { label: "People",    href: `${base}/people` },
          { label: getFullName(person) },
        ]} />
        <PersonHeader treeId={tree.id} treeSlug={tree.slug} person={person} persons={persons} onEdit={() => setEditing(true)} />
        <PersonTimeline person={person} stories={stories} treeSlug={tree.slug} />
        <PersonAbout person={person} />
        <PersonRelationships treeId={tree.id} treeSlug={tree.slug} person={person} persons={persons} relationships={relationships} />
        <PersonPhotos treeId={tree.id} personId={person.id} />
      </div>
    </div>
  );
}
