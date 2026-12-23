import { fetchAvatarBlob } from "@/api/auth";
import { useBlobUrl } from "@/hooks/useBlobUrl";

interface Props {
  userId: string;
  hasAvatar: boolean;
  initials: string;
  size?: number;
  className?: string;
  /** When true, the cache is bypassed (useful right after upload). */
  cacheBust?: number;
}

export function UserAvatar({
  userId, hasAvatar, initials,
  size = 32, className = "", cacheBust,
}: Props) {
  const src = useBlobUrl(
    hasAvatar ? `${userId}:${cacheBust ?? 0}` : null,
    () => fetchAvatarBlob(userId),
  );

  const dimensions = { width: size, height: size };
  const fontSize = Math.max(10, Math.round(size * 0.4));

  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={`rounded-full object-cover bg-muted ${className}`}
        style={dimensions}
      />
    );
  }

  return (
    <div
      className={`rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold shrink-0 select-none ${className}`}
      style={{ ...dimensions, fontSize }}
    >
      {initials}
    </div>
  );
}
