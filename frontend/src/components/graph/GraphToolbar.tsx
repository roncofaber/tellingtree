import { Circle, LayoutGrid, Maximize2, Minimize2, Search } from "lucide-react";
import { PersonPicker } from "@/components/common/PersonPicker";
import type { PersonSummary } from "@/types/person";

export type GraphMode = "tree" | "pedigree";
export type CardStyle = "card" | "bubble";

export function GraphToolbar({
  persons, depth, maxDepth, mode, cardStyle, isFullscreen,
  onDepthChange, onFit, onModeChange, onCardStyleChange, onFind, onToggleFullscreen,
}: {
  persons: PersonSummary[];
  /** 0 shows every generation. */
  depth: number;
  maxDepth: number;
  mode: GraphMode;
  cardStyle: CardStyle;
  isFullscreen: boolean;
  onDepthChange: (depth: number) => void;
  onFit: () => void;
  onModeChange: (mode: GraphMode) => void;
  onCardStyleChange: (style: CardStyle) => void;
  onFind: (personId: string) => void;
  onToggleFullscreen: () => void;
}) {
  return (
    <div className="absolute top-2 right-2 z-10 bg-background/90 backdrop-blur-sm border border-border rounded-lg px-2.5 py-1.5 shadow-sm max-w-[calc(100%-1rem)] flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground font-medium">Depth</span>
        {[1, 2, 3, 4, 5, 0].map(d => {
          const beyond = d > 0 && d > maxDepth;
          return (
            <button key={d} onClick={() => onDepthChange(d)}
              title={beyond ? `Max available: ${maxDepth}` : undefined}
              aria-label={d === 0 ? "All generations" : undefined}
              className={`w-5 h-5 rounded text-[10px] font-semibold transition-colors ${
                depth === d ? "bg-primary text-primary-foreground" :
                beyond ? "bg-muted text-muted-foreground/60 cursor-default" :
                "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}>
              {d === 0 ? "∞" : d}
            </button>
          );
        })}
      </div>
      <div className="w-px h-4 bg-border" />
      <button
        onClick={onFit}
        title="Fit tree to view"
        className="w-5 h-5 rounded text-[10px] font-semibold bg-muted text-muted-foreground hover:bg-muted/80 transition-colors flex items-center justify-center"
      >
        ⊞
      </button>
      <div className="w-px h-4 bg-border" />
      <div className="flex items-center gap-1">
        {(["tree", "pedigree"] as const).map(m => (
          <button key={m} onClick={() => onModeChange(m)}
            className={`px-1.5 h-5 rounded text-[10px] font-medium transition-colors ${
              mode === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}>
            {m === "tree" ? "Full" : "Pedigree"}
          </button>
        ))}
      </div>
      <div className="w-px h-4 bg-border" />
      <div className="flex items-center gap-1">
        <button
          title="Card view"
          onClick={() => onCardStyleChange("card")}
          className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
            cardStyle === "card" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <LayoutGrid className="h-3 w-3" />
        </button>
        <button
          title="Bubble view"
          onClick={() => onCardStyleChange("bubble")}
          className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
            cardStyle === "bubble" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <Circle className="h-3 w-3" />
        </button>
      </div>
      <div className="w-px h-4 bg-border" />
      <PersonPicker
        persons={persons}
        onSelect={p => { if (p) onFind(p.id); }}
        icon={<Search className="h-3 w-3 text-muted-foreground" />}
        placeholder="Find person…"
        className="h-7 w-40 text-xs md:text-xs bg-background/80"
        align="end"
      />
      {document.fullscreenEnabled && (
        <>
          <div className="w-px h-4 bg-border" />
          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="w-5 h-5 rounded text-[10px] font-semibold bg-muted text-muted-foreground hover:bg-muted/80 transition-colors flex items-center justify-center"
          >
            {isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </button>
        </>
      )}
    </div>
  );
}
