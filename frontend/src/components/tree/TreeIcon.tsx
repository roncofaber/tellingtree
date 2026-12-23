import { createElement } from "react";
import { TREE_ICONS } from "@/lib/treeIcons";

export function TreeIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  return createElement(TREE_ICONS[name ?? ""] ?? TREE_ICONS.TreePine, { className });
}
