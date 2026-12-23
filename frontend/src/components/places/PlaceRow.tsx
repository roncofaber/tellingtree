import { useState } from "react";
import { Link } from "react-router-dom";
import type { PlaceDetail } from "@/api/places";
import { DeleteIcon, EditIcon } from "@/components/common/ActionIcons";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";

export function PlaceRow({ place: p, treeSlug, isDeleting, onEdit, onDelete }: {
  place: PlaceDetail;
  treeSlug: string;
  isDeleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? p.persons : p.persons.slice(0, 3);
  const hidden = p.persons.length - 3;

  return (
    <TableRow>
      <TableCell>
        <p className="font-medium text-sm">{p.display_name}</p>
        {p.city && p.city !== p.display_name && (
          <p className="text-xs text-muted-foreground">{[p.city, p.region].filter(Boolean).join(", ")}</p>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell text-xs font-mono text-muted-foreground">
        {p.lat !== null && p.lon !== null
          ? `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`
          : <span className="text-amber-500">Missing</span>}
      </TableCell>
      <TableCell className="hidden lg:table-cell" onClick={e => e.stopPropagation()}>
        {p.persons.length > 0 ? (
          <div className="space-y-0.5">
            {visible.map(pr => (
              <Link
                key={pr.id}
                to={`/trees/${treeSlug}/people/${pr.id}`}
                className="block text-xs text-primary hover:underline"
              >
                {pr.name} <span className="text-muted-foreground">({pr.field})</span>
              </Link>
            ))}
            {hidden > 0 && !expanded && (
              <button
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setExpanded(true)}
              >
                +{hidden} more
              </button>
            )}
            {expanded && (
              <button
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setExpanded(false)}
              >
                Show less
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <Badge variant={p.geocoder === "manual" ? "secondary" : "outline"} className="text-xs">
          {p.geocoder === "manual" ? "Manual" : "Auto"}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="flex gap-1" onClick={e => e.stopPropagation()}>
          <EditIcon onClick={onEdit} />
          <DeleteIcon onClick={onDelete} disabled={isDeleting} />
        </div>
      </TableCell>
    </TableRow>
  );
}
