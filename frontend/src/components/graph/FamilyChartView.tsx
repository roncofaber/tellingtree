import { useEffect, useRef } from "react";
import * as f3 from "family-chart";
import { fetchMediaBlob } from "@/api/media";
import type { AddPersonRelationship, RelativeKind } from "@/components/common/AddPersonDialog";
import { useTreeRole } from "@/hooks/useTreeRole";
import type { FamilyChartData } from "@/lib/familyChart";
import { accentForGender, applyGraphStyle, buildBubbleHtml, buildCardHtml, getResolvedLayout, getResolvedStyle, loadGraphSettings } from "@/lib/graphSettings";
import "family-chart/styles/family-chart.css";

export function FamilyChartView({
  data, mainId, onSelect, onRecenter, onAddRelative, chartRefOut,
  initialDepth, treeId, myPersonId, horizontal, cardStyle, onMaxDepth,
}: {
  data: FamilyChartData;
  mainId: string;
  onSelect?: (personId: string) => void;
  onRecenter?: (personId: string) => void;
  onAddRelative?: (state: AddPersonRelationship) => void;
  chartRefOut?: React.MutableRefObject<f3.Chart | null>;
  initialDepth?: number;
  treeId: string;
  myPersonId?: string | null;
  horizontal?: boolean;
  cardStyle?: "card" | "bubble";
  onMaxDepth?: (max: { ancestry: number; progeny: number }) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<f3.Chart | null>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const dataRef = useRef(data);
  dataRef.current = data;

  const { canEdit } = useTreeRole();
  const cbRef = useRef({ onSelect, onRecenter, onAddRelative, canEdit });
  cbRef.current = { onSelect, onRecenter, onAddRelative, canEdit };

  useEffect(() => {
    const cont = containerRef.current;
    if (!cont || !dataRef.current.length) return;

    const blobUrls = blobUrlsRef.current;

    const timer = setTimeout(() => {
      cont.innerHTML = "";
      try {
        const settings = loadGraphSettings(treeId);
        const style = getResolvedStyle(settings);
        const layout = getResolvedLayout(settings);
        applyGraphStyle(cont, style);

        // Dim non-highlighted links when path-to-main is active.
        // CSS :has() is simpler and more performant than a MutationObserver.
        const styleEl = document.createElement("style");
        styleEl.textContent = `
          .link { transition: stroke-opacity 0.25s ease; }
          svg:has(.f3-path-to-main) .link:not(.f3-path-to-main) { stroke-opacity: 0.12; }
        `;
        cont.appendChild(styleEl);

        const chart = f3.createChart(cont, dataRef.current as f3.Data);
        const isBubble = cardStyle === "bubble";
        chart.setCardYSpacing(isBubble ? layout.cardYSpacing + 20 : layout.cardYSpacing);
        chart.setCardXSpacing(isBubble ? 120 : layout.cardXSpacing);
        chart.setTransitionTime(layout.transitionTime);
        chart.setSingleParentEmptyCard(false);
        chart.setShowSiblingsOfMain(layout.showSiblings);
        chart.setSortChildrenFunction((a, b) => {
          const ya = (a.data.birthday || "").replace(/\D/g, "").slice(0, 4);
          const yb = (b.data.birthday || "").replace(/\D/g, "").slice(0, 4);
          return (ya || "9999").localeCompare(yb || "9999");
        });
        if (horizontal) chart.setOrientationHorizontal();
        if (initialDepth) { chart.setAncestryDepth(initialDepth); chart.setProgenyDepth(initialDepth); }

        const onMaxDepthCb = onMaxDepth;
        chart.setAfterUpdate(() => {
          cont.querySelectorAll<SVGPathElement>(".link").forEach(link => {
            link.style.stroke = style.linkColor;
            link.style.strokeWidth = `${style.linkWidth}px`;
          });

          try {
            const mid = chart.getMainDatum()?.data?.id;
            if (mid && onMaxDepthCb) onMaxDepthCb(chart.getMaxDepth(mid));
          } catch { /* */ }

          // Inject avatars after the full render pass — setOnCardUpdate fires too early
          // (before setCardInnerHtmlCreator populates the DOM), so we do it here instead.
          if (isBubble) {
            cont.querySelectorAll<HTMLElement>(".tt-bubble-circle[data-avatar-id]").forEach(circle => {
              const avatarId = circle.dataset.avatarId;
              if (!avatarId || circle.dataset.avatarLoading || circle.dataset.avatarLoaded) return;
              circle.dataset.avatarLoading = "1";
              fetchMediaBlob(treeId, avatarId).then(url => {
                blobUrls.add(url);
                const img = document.createElement("img");
                img.style.cssText = "width:100%;height:100%;max-width:none;object-fit:cover;border-radius:50%;display:block;";
                img.src = url;
                circle.querySelector(".tt-bubble-initials")?.remove();
                circle.appendChild(img);
                circle.dataset.avatarLoaded = "1";
                delete circle.dataset.avatarLoading;
              }).catch(() => { delete circle.dataset.avatarLoading; });
            });

            // Restyle mini-tree indicators as small circles instead of rectangles.
            // Use CSS vars directly — family-chart's card-male/female classes target <rect>, not <circle>.
            // Override top/z-index: library sets top:-15px z-index:-1 which hides it behind the card.
            cont.querySelectorAll<HTMLElement>(".mini-tree").forEach(el => {
              if (el.dataset.restyled) return;
              el.dataset.restyled = "1";
              el.style.top = "-5px";
              el.style.right = "0px";
              el.style.zIndex = "2";
              el.innerHTML = `<svg viewBox="0 0 34 14" width="26" height="10" style="overflow:visible;">
                <line x1="8" y1="7" x2="26" y2="7" stroke="currentColor" stroke-opacity="0.2" stroke-width="1.5"/>
                <circle cx="8" cy="7" r="5" fill="var(--male-color)"/>
                <circle cx="26" cy="7" r="5" fill="var(--female-color)"/>
              </svg>`;
            });
          }
        });

        const card = chart.setCardHtml();
        card.setMiniTree(layout.showMiniTree);
        if (layout.showPathToMain) card.setOnHoverPathToMain();

        if (isBubble) {
          card.setCardDim({ w: 90, h: 110, img_w: 0, img_h: 0, img_x: 0, img_y: 0, text_x: 0, text_y: 0 });
        } else {
          card.setCardDim({ w: 180, h: 90, img_w: 0, img_h: 0, img_x: 0, img_y: 0, text_x: 0, text_y: 0 });
        }
        card.setStyle("rect");

        const myId = myPersonId;
        card.setCardInnerHtmlCreator((d: f3.TreeDatum) => {
          const dd = d.data.data as Record<string, string>;
          const isMain = !!(d.data as { main?: boolean }).main;
          return isBubble
            ? buildBubbleHtml(dd, style, { isMain, isMe: d.data.id === myId })
            : buildCardHtml(dd, style, { isMain, isMe: d.data.id === myId });
        });

        card.setOnCardClick((e: MouseEvent, d: f3.TreeDatum) => {
          if (e.ctrlKey || e.metaKey || e.detail === 2) {
            cbRef.current.onRecenter?.(d.data.id);
            return;
          }
          cbRef.current.onSelect?.(d.data.id);
        });

        card.setOnCardUpdate(function(this: HTMLElement, d: f3.TreeDatum) {
          if (d.data.to_add || d.data.unknown) return;

          const dd = d.data.data as Record<string, string>;
          const personName = `${dd["first name"] ?? ""} ${dd["last name"] ?? ""}`.trim() || "Unnamed";
          const id = d.data.id;
          const accent = accentForGender(dd._gender ?? "unknown", style);

          const cardEl = this.querySelector(".card") as HTMLElement;
          if (!cardEl) return;
          cardEl.style.position = "relative";
          cardEl.style.overflow = "visible";

          // Add/relative + buttons
          if (!cbRef.current.canEdit || this.querySelector(".tt-add-btn")) return;

          const buttons = [
            { rel: "parent",  title: "Add parent",  css: "top:-12px;left:50%;transform:translateX(-50%);" },
            { rel: "child",   title: "Add child",   css: "bottom:-12px;left:50%;transform:translateX(-50%);" },
            { rel: "sibling", title: "Add sibling",  css: "top:50%;left:-12px;transform:translateY(-50%);" },
            { rel: "spouse",  title: "Add partner",  css: "top:50%;right:-12px;transform:translateY(-50%);" },
          ];

          for (const { rel, title, css } of buttons) {
            const btn = document.createElement("button");
            btn.className = "tt-add-btn";
            btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 10 10"><line x1="5" y1="1" x2="5" y2="9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
            btn.title = title;
            btn.style.cssText = `position:absolute;${css}width:20px;height:20px;border-radius:50%;border:1.5px solid var(--border);background:var(--popover);color:var(--muted-foreground);cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:0;transition:all 0.15s;pointer-events:auto;z-index:10;box-shadow:0 1px 3px rgba(0,0,0,0.08);padding:0;`;
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              cbRef.current.onAddRelative?.({ anchorId: id, anchorName: personName, relation: rel as RelativeKind });
            });
            btn.addEventListener("mouseenter", () => { btn.style.background = accent; btn.style.color = "var(--popover)"; btn.style.borderColor = accent; btn.style.transform += " scale(1.15)"; });
            btn.addEventListener("mouseleave", () => { btn.style.background = "var(--popover)"; btn.style.color = "var(--muted-foreground)"; btn.style.borderColor = "var(--border)"; btn.style.transform = btn.style.transform.replace(/ scale\(1\.15\)/, ""); });
            cardEl.appendChild(btn);
          }

          cardEl.addEventListener("mouseenter", () => {
            cardEl.querySelectorAll<HTMLElement>(".tt-add-btn").forEach(b => { b.style.opacity = "1"; });
          });
          cardEl.addEventListener("mouseleave", () => {
            cardEl.querySelectorAll<HTMLElement>(".tt-add-btn").forEach(b => { b.style.opacity = "0"; });
          });
        });

        chart.updateMainId(mainId);
        chart.updateTree({ initial: true, tree_position: "fit" });
        chartRef.current = chart;
        if (chartRefOut) chartRefOut.current = chart;
      } catch (e) {
        console.error("[FamilyChart] init error:", e);
      }
    }, 50);

    return () => {
      clearTimeout(timer);
      if (cont) cont.innerHTML = "";
      chartRef.current = null;
      blobUrls.forEach(url => URL.revokeObjectURL(url));
      blobUrls.clear();
    };
  }, [horizontal, cardStyle]); // eslint-disable-line

  // Smooth data update — fires when pedigree filters or persons change,
  // avoids a full chart reinit by calling updateData() in place.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !data.length) return;
    chart.updateData(data as f3.Data);
    chart.updateMainId(mainId);
    chart.updateTree({});
  }, [data]); // eslint-disable-line

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !mainId) return;
    chart.updateMainId(mainId);
    chart.updateTree({});
  }, [mainId]);

  return <div ref={containerRef} className="f3" style={{ width: "100%", height: "100%" }} />;
}
