import { useEffect, useEffectEvent, useState } from "react";

/**
 * Object URL of a file that needs the access token, or null until it has loaded.
 * `key` identifies the file: a new key loads again, null loads nothing.
 */
export function useBlobUrl(key: string | null, load: () => Promise<string>): string | null {
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);
  const onLoad = useEffectEvent(load);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    let url: string | null = null;
    onLoad()
      .then((result) => {
        if (cancelled) { URL.revokeObjectURL(result); return; }
        url = result;
        setLoaded({ key, url: result });
      })
      .catch(() => { if (!cancelled) setLoaded(null); });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);

  return key && loaded?.key === key ? loaded.url : null;
}
