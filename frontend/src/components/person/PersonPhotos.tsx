import { useQuery } from "@tanstack/react-query";
import { AuthImage } from "@/components/common/AuthImage";
import { SectionCard } from "@/components/common/SectionCard";
import { EMPTY_LIST } from "@/lib/constants";
import { mediaQuery } from "@/lib/queries";

export function PersonPhotos({ treeId, personId }: { treeId: string; personId: string }) {
  const { data: media = EMPTY_LIST } = useQuery(mediaQuery(treeId));
  const photos = media.filter(m => m.person_id === personId && m.mime_type?.startsWith("image/"));
  if (photos.length === 0) return null;

  return (
    <SectionCard title="Photos">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {photos.map(m => (
          <div key={m.id} className="aspect-square rounded-lg overflow-hidden border">
            <AuthImage treeId={treeId} mediaId={m.id} alt={m.original_filename} className="w-full h-full object-cover" />
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
