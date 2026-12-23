export function PersonAvatar({ initials, imgUrl, size = 64 }: { initials: string; imgUrl?: string | null; size?: number }) {
  if (imgUrl) return <img src={imgUrl} alt="" className="rounded-full object-cover border shrink-0" style={{ width: size, height: size }} />;
  return (
    <div className="rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600 shrink-0" style={{ width: size, height: size, fontSize: size * 0.32 }}>
      {initials}
    </div>
  );
}
