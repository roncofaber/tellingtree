import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { EMPTY_LIST } from "@/lib/constants";
import { personsQuery, relationshipsQuery } from "@/lib/queries";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { deletePerson } from "@/api/persons";
import { EditIcon, DeleteIcon } from "@/components/common/ActionIcons";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { formatFlexDate } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { TableRowsSkeleton } from "@/components/common/Skeleton";
import { useTreeRole } from "@/hooks/useTreeRole";
import { usePagination } from "@/hooks/usePagination";
import { AddPersonDialog } from "@/components/common/AddPersonDialog";
import type { PersonSummary } from "@/types/person";
import { getFullName, matchesName, nameKey } from "@/lib/person";
import { Pagination } from "@/components/common/Pagination";
import { ScrollTable } from "@/components/common/ScrollTable";

type SortKey = "name-asc" | "name-desc" | "birth-asc" | "birth-desc" | "added-desc";

function sortPersons(persons: PersonSummary[], sort: SortKey): PersonSummary[] {
  return [...persons].sort((a, b) => {
    const nameA = nameKey(a);
    const nameB = nameKey(b);
    switch (sort) {
      case "name-asc":   return nameA.localeCompare(nameB);
      case "name-desc":  return nameB.localeCompare(nameA);
      case "birth-asc":  return (a.birth_date ?? "9999").localeCompare(b.birth_date ?? "9999");
      case "birth-desc": return (b.birth_date ?? "0000").localeCompare(a.birth_date ?? "0000");
      case "added-desc": return b.created_at.localeCompare(a.created_at);
      default: return 0;
    }
  });
}

export function PersonsTab({ treeId }: { treeId: string }) {
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const { canEdit } = useTreeRole();

  // Filter state
  const [search,  setSearch]  = useState("");
  const [sexFilter, setSexFilter] = useState<string>("all");
  const [livingFilter, setLivingFilter] = useState<string>("all");
  const [sort,    setSort]    = useState<SortKey>("name-asc");

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState(50);

  const { data, isLoading } = useQuery(personsQuery(treeId));

  const { data: relationships = EMPTY_LIST } = useQuery(relationshipsQuery(treeId));

  // A relationship can be stored once in each direction
  const connections = useMemo(() => {
    const byPerson = new Map<string, Set<string>>();
    const add = (id: string, other: string) => byPerson.set(id, (byPerson.get(id) ?? new Set()).add(other));
    for (const r of relationships) {
      add(r.person_a_id, r.person_b_id);
      add(r.person_b_id, r.person_a_id);
    }
    return byPerson;
  }, [relationships]);

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: (id: string) => deletePerson(treeId, id),
    successMessage: "Person deleted",
  });

  // Client-side filter + sort
  const filtered = useMemo(() => {
    let items = data ?? [];
    if (search.trim()) items = items.filter(p => matchesName(p, search));
    if (sexFilter !== "all") items = items.filter((p) => (p.gender ?? "unknown") === sexFilter);
    if (livingFilter === "living") items = items.filter((p) => p.is_living === true);
    if (livingFilter === "deceased") items = items.filter((p) => p.is_living === false);
    return sortPersons(items, sort);
  }, [data, search, sexFilter, livingFilter, sort]);

  const { pageItems, ...paging } = usePagination(filtered, pageSize, `${search}|${sexFilter}|${livingFilter}|${sort}`);

  if (isLoading) return <TableRowsSkeleton rows={8} />;

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-between shrink-0">
        <div className="flex flex-wrap gap-2 items-center flex-1 min-w-0">
          <Input
            placeholder="Search by name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full sm:w-48"
          />
          <Select value={sexFilter} onValueChange={(v) => { if (v !== null) setSexFilter(v); }}>
            <SelectTrigger className="h-8 w-36">
              <span className="text-sm">{sexFilter === "all" ? "All sexes" : sexFilter.charAt(0).toUpperCase() + sexFilter.slice(1)}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sexes</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="unknown">Unknown</SelectItem>
            </SelectContent>
          </Select>
          <Select value={livingFilter} onValueChange={(v) => { if (v !== null) setLivingFilter(v); }}>
            <SelectTrigger className="h-8 w-36">
              <span className="text-sm">{livingFilter === "all" ? "All status" : livingFilter === "living" ? "Living" : "Deceased"}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="living">Living</SelectItem>
              <SelectItem value="deceased">Deceased</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => { if (v !== null) setSort(v as SortKey); }}>
            <SelectTrigger className="h-8 w-40">
              <span className="text-sm">{sort === "name-asc" ? "Name A→Z" : sort === "name-desc" ? "Name Z→A" : sort === "birth-asc" ? "Birth (oldest)" : sort === "birth-desc" ? "Birth (newest)" : "Recently added"}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">Name A→Z</SelectItem>
              <SelectItem value="name-desc">Name Z→A</SelectItem>
              <SelectItem value="birth-asc">Birth (oldest)</SelectItem>
              <SelectItem value="birth-desc">Birth (newest)</SelectItem>
              <SelectItem value="added-desc">Recently added</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {filtered.length} / {data?.length ?? 0} people
          </span>
        </div>
        {canEdit && <Button className="h-8 shrink-0" onClick={() => setAddDialogOpen(true)}>+ Add PersonSummary</Button>}
        <AddPersonDialog open={addDialogOpen} treeId={treeId} onClose={() => setAddDialogOpen(false)} />
      </div>

      <ScrollTable
        items={pageItems}
        rowKey={p => p.id}
        emptyMessage={search || sexFilter !== "all" || livingFilter !== "all" ? "No people match the current filters." : "No people yet."}
        columns={[
          {
            header: "Name", width: "w-[25%]", className: "max-w-[250px]",
            cell: p => (
              <>
                <Link to={`/trees/${treeSlug}/people/${p.id}`} className="text-primary hover:underline font-medium truncate block" title={getFullName(p)}>
                  {getFullName(p)}
                </Link>
                {p.nickname && <span className="text-xs text-muted-foreground truncate block">"{p.nickname}"</span>}
              </>
            ),
          },
          {
            header: "Born", width: "w-[15%]", from: "sm", className: "text-sm",
            cell: p => formatFlexDate(p.birth_date, p.birth_date_qualifier, p.birth_date_2, p.birth_date_original, p.birth_date_precision, p.birth_date_2_precision) ?? "—",
          },
          {
            header: "Died", width: "w-[15%]", from: "sm", className: "text-sm",
            cell: p => formatFlexDate(p.death_date, p.death_date_qualifier, p.death_date_2, p.death_date_original, p.death_date_precision, p.death_date_2_precision) ?? "—",
          },
          { header: "Sex", width: "w-[8%]", from: "md", className: "text-sm capitalize", cell: p => p.gender ?? "—" },
          { header: "Occupation", width: "w-[15%]", from: "md", className: "text-sm", cell: p => p.occupation ?? "—" },
          { header: "Links", width: "w-[8%]", from: "lg", className: "text-sm text-muted-foreground", cell: p => connections.get(p.id)?.size ?? 0 },
          {
            header: "Actions", width: "w-[14%]",
            cell: p => canEdit && (
              <div className="flex gap-1.5">
                <EditIcon href={`/trees/${treeSlug}/people/${p.id}`} />
                <DeleteIcon onClick={() => setDeleteId(p.id)} disabled={deleteMut.isPending} />
              </div>
            ),
          },
        ]}
      />

      <Pagination {...paging}>
        {filtered.length > 25 && (
          <Select value={String(pageSize)} onValueChange={(v) => { if (v !== null) { setPageSize(Number(v)); paging.setPage(0); } }}>
            <SelectTrigger aria-label="People per page" className="h-7 w-24 text-xs">
              <span className="text-xs">Show {pageSize}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="25">Show 25</SelectItem>
              <SelectItem value="50">Show 50</SelectItem>
              <SelectItem value="100">Show 100</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Pagination>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) deleteMut.mutate(deleteId); }}
        title="Delete person?"
        message="This person will be moved to the trash."
        confirmLabel="Move to trash"
      />
    </div>
  );
}
