import { useEffect, useRef } from "react";
import * as f3 from "family-chart";
import { applyGraphStyle, buildCardHtml, type GraphLayout, type GraphStyle } from "@/lib/graphSettings";
import "family-chart/styles/family-chart.css";

const PREVIEW_DATA: f3.Data = [
  { id: "gf", data: { gender: "M", _gender: "male", "first name": "James", "last name": "Smith", nickname: "", birthday: "1935–2010" }, rels: { spouses: ["gm"], children: ["dad", "aunt"], parents: [] } },
  { id: "gm", data: { gender: "F", _gender: "female", "first name": "Mary", "last name": "Smith", nickname: "Mamie", birthday: "1938–2015" }, rels: { spouses: ["gf"], children: ["dad", "aunt"], parents: [] } },
  { id: "dad", data: { gender: "M", _gender: "male", "first name": "Robert", "last name": "Smith", nickname: "", birthday: "b. 1960" }, rels: { spouses: ["mom"], children: ["kid"], parents: ["gf", "gm"] } },
  { id: "mom", data: { gender: "F", _gender: "female", "first name": "Sarah", "last name": "Jones", nickname: "", birthday: "b. 1962" }, rels: { spouses: ["dad"], children: ["kid"], parents: [] } },
  { id: "aunt", data: { gender: "F", _gender: "female", "first name": "Linda", "last name": "Smith", nickname: "", birthday: "b. 1965" }, rels: { spouses: [], children: [], parents: ["gf", "gm"] } },
  { id: "kid", data: { gender: "M", _gender: "male", "first name": "You", "last name": "Smith", nickname: "Buddy", birthday: "b. 1990" }, rels: { spouses: [], children: [], parents: ["dad", "mom"] } },
];

export function GraphPreview({ style, layout }: { style: GraphStyle; layout: GraphLayout }) {
  const ref = useRef<HTMLDivElement>(null);
  const keyRef = useRef(0);

  const styleKey = JSON.stringify(style);
  const layoutKey = JSON.stringify(layout);

  useEffect(() => {
    const cont = ref.current;
    if (!cont) return;

    keyRef.current++;
    const myKey = keyRef.current;

    const timer = setTimeout(() => {
      if (keyRef.current !== myKey) return;
      cont.innerHTML = "";
      try {
        applyGraphStyle(cont, style);
        const chart = f3.createChart(cont, PREVIEW_DATA);
        chart.setCardYSpacing(layout.cardYSpacing);
        chart.setCardXSpacing(layout.cardXSpacing);
        chart.setTransitionTime(Math.min(layout.transitionTime, 400));
        chart.setSingleParentEmptyCard(false);
        chart.setShowSiblingsOfMain(layout.showSiblings);
        chart.setAncestryDepth(2);
        chart.setProgenyDepth(2);

        chart.setAfterUpdate(() => {
          cont.querySelectorAll<SVGPathElement>(".link").forEach(link => {
            link.style.stroke = style.linkColor;
            link.style.strokeWidth = `${style.linkWidth}px`;
          });
        });

        const card = chart.setCardHtml();
        card.setMiniTree(layout.showMiniTree);
        if (layout.showPathToMain) card.setOnHoverPathToMain();
        card.setCardDim({ w: 180, h: 90, img_w: 0, img_h: 0, img_x: 0, img_y: 0, text_x: 0, text_y: 0 });
        card.setStyle("rect");
        card.setCardInnerHtmlCreator((d: f3.TreeDatum) => {
          const dd = d.data.data as Record<string, string>;
          const isMain = !!(d.data as { main?: boolean }).main;
          return buildCardHtml(dd, style, { isMain });
        });
        chart.updateMainId("dad");
        chart.updateTree({ initial: true, tree_position: "fit" });
      } catch (e) {
        console.error("[GraphPreview] error:", e);
      }
    }, 100);

    return () => { clearTimeout(timer); };
  }, [styleKey, layoutKey]); // eslint-disable-line

  return (
    <div ref={ref} className="f3 family-chart-light rounded-lg overflow-hidden border" style={{ width: "100%", height: 280 }} />
  );
}
