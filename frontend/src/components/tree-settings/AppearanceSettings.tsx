import { lazy, Suspense } from "react";
import { Field } from "@base-ui/react/field";
import { useQuery } from "@tanstack/react-query";
import { FormField, FormGroup } from "@/components/common/FormField";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { PersonPicker } from "@/components/common/PersonPicker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGraphSettings } from "@/hooks/useGraphSettings";
import { EMPTY_LIST } from "@/lib/constants";
import { getResolvedLayout, getResolvedStyle, type GraphLayout, type GraphStyle } from "@/lib/graphSettings";
import { personsQuery } from "@/lib/queries";

const GraphPreview = lazy(() => import("@/components/tree-settings/GraphPreview").then(m => ({ default: m.GraphPreview })));

function rgbToHex(color: string): string {
  if (color.startsWith("#")) return color.length === 4
    ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}` : color;
  const m = color.match(/(\d+)/g);
  if (!m || m.length < 3) return "#888888";
  return "#" + m.slice(0, 3).map(n => parseInt(n).toString(16).padStart(2, "0")).join("");
}

type ColorKey = { [K in keyof GraphStyle]: GraphStyle[K] extends string ? K : never }[keyof GraphStyle];

export function AppearanceSettings({ treeId }: { treeId: string }) {
  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));
  const [graphSettings, update] = useGraphSettings(treeId);
  const layout = getResolvedLayout(graphSettings);
  const style = getResolvedStyle(graphSettings);
  const updateLayout = (patch: Partial<GraphLayout>) => update({ layout: { ...graphSettings.layout, ...patch } });
  const updateStyle = (patch: Partial<GraphStyle>) => update({ style: { ...graphSettings.style, ...patch } });

  const swatches = (...colors: [label: string, key: ColorKey][]) => colors.map(([label, key]) => (
    <div key={key} className="flex items-center gap-1.5">
      <input type="color" value={rgbToHex(style[key])} onChange={e => updateStyle({ [key]: e.target.value })} className="w-6 h-6 rounded border cursor-pointer" />
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  ));

  return (
    <>
      <Card>
        <CardContent className="pt-5 space-y-5">
          {/* Navigation */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Navigation</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <FormField label="Center person" small>
                <PersonPicker
                  persons={persons}
                  value={graphSettings.defaultRootPersonId}
                  onSelect={p => update({ defaultRootPersonId: p?.id ?? null })}
                  placeholder="Search…"
                  className="h-7 text-xs md:text-xs"
                />
              </FormField>
              <FormGroup label="Default depth" small>
                <div className="flex items-center gap-1">
                  {[1,2,3,4,5,6,0].map(d => (
                    <button key={d} className={`w-6 h-6 rounded text-xs font-medium transition-colors ${graphSettings.maxDepth===d?"bg-primary text-primary-foreground":"bg-muted hover:bg-muted/80"}`}
                      onClick={() => update({ maxDepth: d })}>
                      {d===0?"∞":d}
                    </button>
                  ))}
                </div>
              </FormGroup>
            </div>
          </div>

          <hr className="border-border" />

          {/* Layout & animation */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Layout</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Speed" small className="space-y-0.5">
                <Field.Control type="range" min="200" max="1500" step="100" value={layout.transitionTime}
                  onChange={e => updateLayout({ transitionTime: parseInt(e.target.value) })} className="w-full" />
                <span className="text-xs text-muted-foreground">{layout.transitionTime}ms</span>
              </FormField>
              <FormField label="H-spacing" small className="space-y-0.5">
                <Field.Control type="range" min="140" max="500" step="20" value={layout.cardXSpacing}
                  onChange={e => updateLayout({ cardXSpacing: parseInt(e.target.value) })} className="w-full" />
                <span className="text-xs text-muted-foreground">{layout.cardXSpacing < 180 ? `overlap ${180 - layout.cardXSpacing}px` : `${layout.cardXSpacing - 180}px gap`}</span>
              </FormField>
              <FormField label="V-spacing" small className="space-y-0.5">
                <Field.Control type="range" min="100" max="300" step="25" value={layout.cardYSpacing}
                  onChange={e => updateLayout({ cardYSpacing: parseInt(e.target.value) })} className="w-full" />
                <span className="text-xs text-muted-foreground">{layout.cardYSpacing}px</span>
              </FormField>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={layout.showMiniTree} onChange={e => updateLayout({ showMiniTree: e.target.checked })} />
                Expand icons
              </label>
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={layout.showPathToMain} onChange={e => updateLayout({ showPathToMain: e.target.checked })} />
                Path highlight
              </label>
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={layout.showSiblings} onChange={e => updateLayout({ showSiblings: e.target.checked })} />
                Siblings
              </label>
            </div>
          </div>

          <hr className="border-border" />

          {/* Colors */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Colors</h3>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-3">
                <span className="text-xs text-muted-foreground w-full">Card fill colors</span>
                {swatches(["Male", "maleColor"], ["Female", "femaleColor"], ["Other", "otherColor"], ["Unknown", "unknownColor"])}
              </div>
              <div className="flex flex-wrap gap-3">
                <span className="text-xs text-muted-foreground w-full">Accent colors (last name, stripe)</span>
                {swatches(["Male", "maleAccent"], ["Female", "femaleAccent"], ["Other", "otherAccent"], ["Unknown", "unknownAccent"])}
              </div>
              <div className="flex flex-wrap gap-3">
                <span className="text-xs text-muted-foreground w-full">Graph</span>
                {swatches(["Lines", "linkColor"], ["Path highlight", "pathAccent"], ["Background", "bgColor"], ["Card bg", "cardBg"], ["Text", "textColor"], ["Muted", "mutedColor"])}
                <div className="flex items-center gap-1.5">
                  <input type="range" min="0.5" max="4" step="0.5" value={style.linkWidth}
                    onChange={e => updateStyle({ linkWidth: parseFloat(e.target.value) })} className="w-16" />
                  <span className="text-xs text-muted-foreground">Lines {style.linkWidth}px</span>
                </div>
              </div>
            </div>
          </div>

          {/* Reset */}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => update({ layout: undefined, style: undefined })}>
              Reset all to defaults
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Live preview</CardTitle></CardHeader>
        <CardContent>
          <Suspense fallback={<div className="h-[280px]"><LoadingSpinner /></div>}><GraphPreview style={style} layout={layout} /></Suspense>
        </CardContent>
      </Card>
    </>
  );
}
