import type { CSSProperties } from "react";

/** Colors of a tag: a tint of its color behind text that stays readable in light and dark mode. */
export function tagStyle(color: string | null): CSSProperties | undefined {
  if (!color) return undefined;
  return {
    backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
    color: `color-mix(in oklab, ${color} 50%, var(--foreground))`,
  };
}
