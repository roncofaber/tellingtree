import { fetchMediaBlob } from "@/api/media";
import { useBlobUrl } from "@/hooks/useBlobUrl";

interface Props {
  treeId: string;
  mediaId: string;
  alt?: string;
  className?: string;
}

export function AuthImage({ treeId, mediaId, alt, className }: Props) {
  const src = useBlobUrl(`${treeId}:${mediaId}`, () => fetchMediaBlob(treeId, mediaId));

  if (!src) return <div className={className} />;
  return <img src={src} alt={alt} className={className} />;
}
