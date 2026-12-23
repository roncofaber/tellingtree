import { useState } from "react";
import { type GraphSettings, loadGraphSettings, saveGraphSettings } from "@/lib/graphSettings";

/** The graph preferences this browser keeps for a tree, and a function to change some of them. */
export function useGraphSettings(treeId: string) {
  const [settings, setSettings] = useState(() => loadGraphSettings(treeId));
  const update = (patch: Partial<GraphSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveGraphSettings(treeId, next);
  };
  return [settings, update] as const;
}
