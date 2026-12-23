import { genderColor } from "@/lib/person";

export function PersonAvatar({ initials, gender, imgUrl, size = 64 }: { initials: string; gender?: string | null; imgUrl?: string | null; size?: number }) {
  if (imgUrl) return <img src={imgUrl} alt="" className="rounded-full object-cover border shrink-0" style={{ width: size, height: size }} />;
  return (
    <div className={`${genderColor(gender)} rounded-full flex items-center justify-center font-bold text-white shrink-0`} style={{ width: size, height: size, fontSize: size * 0.32 }}>
      {initials}
    </div>
  );
}
