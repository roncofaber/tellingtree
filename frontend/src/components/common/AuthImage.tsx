import { useEffect, useState } from "react";
import { fetchMediaBlob } from "@/api/media";

interface Props {
  treeId: string;
  mediaId: string;
  alt?: string;
  className?: string;
}

export function AuthImage({ treeId, mediaId, alt, className }: Props) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    fetchMediaBlob(treeId, mediaId)
      .then(u => {
        if (cancelled) { URL.revokeObjectURL(u); return; }
        url = u;
        setSrc(u);
      })
      .catch(() => { if (!cancelled) setSrc(null); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [treeId, mediaId]);

  if (!src) return <div className={className} />;
  return <img src={src} alt={alt} className={className} />;
}
