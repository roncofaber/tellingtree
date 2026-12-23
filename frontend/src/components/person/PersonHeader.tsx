import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Merge, Network, Printer, Star } from "lucide-react";
import { toast } from "sonner";
import { fetchMediaBlob, uploadMedia } from "@/api/media";
import { deletePerson, updatePerson } from "@/api/persons";
import { AvatarCropDialog } from "@/components/common/AvatarCropDialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { MergePersonDialog } from "@/components/person/MergePersonDialog";
import { PersonAvatar } from "@/components/person/PersonAvatar";
import { Button } from "@/components/ui/button";
import { useBlobUrl } from "@/hooks/useBlobUrl";
import { useGraphSettings } from "@/hooks/useGraphSettings";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { useTreeRole } from "@/hooks/useTreeRole";
import { formatFlexDate } from "@/lib/dates";
import { getFullName, getInitials } from "@/lib/person";
import { placeQuery } from "@/lib/queries";
import type { Person, PersonSummary } from "@/types/person";

export function PersonHeader({ treeId, treeSlug, person, persons, onEdit }: {
  treeId: string;
  treeSlug: string;
  person: Person;
  persons: PersonSummary[];
  onEdit: () => void;
}) {
  const navigate = useNavigate();
  const { canEdit } = useTreeRole();
  const [graphSettings, updateGraphSettings] = useGraphSettings(treeId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const { data: birthPlace } = useQuery(placeQuery(person.birth_place_id));

  const base = `/trees/${treeSlug}`;
  const name = getFullName(person);
  const initials = getInitials(person);
  const isMe = graphSettings.myPersonId === person.id;
  const birthFmt = formatFlexDate(person.birth_date, person.birth_date_qualifier, person.birth_date_2, person.birth_date_original, person.birth_date_precision, person.birth_date_2_precision);
  const deathFmt = formatFlexDate(person.death_date, person.death_date_qualifier, person.death_date_2, person.death_date_original, person.death_date_precision, person.death_date_2_precision);

  const toggleMe = () => {
    updateGraphSettings(isMe ? { myPersonId: null } : { myPersonId: person.id, defaultRootPersonId: person.id });
    toast.success(isMe ? `Removed as "you" in this tree` : `${name} set as you in this tree`);
  };

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: () => deletePerson(treeId, person.id),
    onSuccess: () => navigate(base),
    successMessage: "Person deleted",
  });

  const picRef = useRef<HTMLInputElement>(null);
  const picMut = useTreeMutation(treeId, {
    mutationFn: async (file: File) => {
      const media = await uploadMedia(treeId, file, { person_id: person.id });
      await updatePerson(treeId, person.id, { profile_picture_id: media.id });
    },
    successMessage: "Profile picture updated",
  });

  const [cropFile, setCropFile] = useState<File | null>(null);
  const pictureId = person.profile_picture_id;
  const profilePicUrl = useBlobUrl(
    pictureId ? `${treeId}:${pictureId}` : null,
    () => fetchMediaBlob(treeId, pictureId!),
  );

  return (
    <>
      <input ref={picRef} type="file" accept="image/*" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} />
      <div className="space-y-3">
        <div className="flex items-start gap-4">
          <button onClick={() => picRef.current?.click()} className="relative group shrink-0" title={canEdit ? "Change photo" : undefined} disabled={!canEdit || picMut.isPending}>
            <PersonAvatar initials={initials} imgUrl={profilePicUrl} size={72} />
            {canEdit && <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-white text-xs font-medium">{picMut.isPending ? "…" : "Edit"}</span>
            </div>}
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold leading-tight">
              {name}
              {person.maiden_name && <span className="text-lg font-normal text-muted-foreground ml-2">(née {person.maiden_name})</span>}
            </h1>
            {person.nickname && <p className="text-sm text-muted-foreground italic">"{person.nickname}"</p>}
            <p className="text-sm text-muted-foreground mt-1">
              {birthFmt && deathFmt ? `${birthFmt} – ${deathFmt}` : birthFmt ? `b. ${birthFmt}` : deathFmt ? `d. ${deathFmt}` : null}
              {(birthPlace?.display_name || person.birth_location) && (
                <span> · {birthPlace?.display_name ?? person.birth_location}</span>
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={toggleMe}
            title={isMe ? "This is you in this tree — click to unset" : "Set as you in this tree"}
            className={isMe ? "text-amber-500 border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950" : ""}
          >
            <Star className={`h-3.5 w-3.5 mr-1.5 ${isMe ? "fill-amber-500" : ""}`} />
            {isMe ? "You" : "Set as me"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`${base}/graph?root=${person.id}`)}>
            <Network className="h-3.5 w-3.5 mr-1.5" />
            Graph
          </Button>
          {canEdit && <Button variant="outline" size="sm" onClick={onEdit}>Edit</Button>}
          {canEdit && <Button variant="outline" size="sm" onClick={() => setMergeOpen(true)}>
            <Merge className="h-3.5 w-3.5 mr-1.5" />
            Merge
          </Button>}
          <Button variant="outline" size="sm" onClick={() => window.print()} className="print:hidden">
            <Printer className="h-3.5 w-3.5 mr-1.5" />
            Print
          </Button>
          {canEdit && <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)} disabled={deleteMut.isPending}>Delete</Button>}
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => deleteMut.mutate()}
        title={`Delete ${name}?`}
        message="This person will be moved to the trash. You can restore them from the tree settings."
        confirmLabel="Move to trash"
        isPending={deleteMut.isPending}
      />
      <MergePersonDialog open={mergeOpen} treeId={treeId} person={person} persons={persons} onClose={() => setMergeOpen(false)} />
      {cropFile && (
        <AvatarCropDialog
          file={cropFile}
          onConfirm={(blob) => {
            setCropFile(null);
            picMut.mutate(new File([blob], "photo.jpg", { type: "image/jpeg" }));
          }}
          onCancel={() => setCropFile(null)}
        />
      )}
    </>
  );
}
