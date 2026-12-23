import { lazy, Suspense, useMemo, useState } from "react";

import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { personsQuery, relationshipsQuery, storiesQuery, tagsQuery } from "@/lib/queries";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { EMPTY_LIST } from "@/lib/constants";
import { createStory, deleteStory } from "@/api/stories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { StoryListSkeleton } from "@/components/common/Skeleton";
import { DeleteIcon } from "@/components/common/ActionIcons";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { extractMentionPersonIds } from "@/components/editor/storyContent";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { LocationInput } from "@/components/common/LocationInput";
import { loadGraphSettings } from "@/lib/graphSettings";
import { useTreeRole } from "@/hooks/useTreeRole";
import { usePagination } from "@/hooks/usePagination";
import { UnsavedChangesGuard } from "@/components/common/UnsavedChangesGuard";
import type { Story } from "@/types/story";
import { PersonPicker } from "@/components/common/PersonPicker";
import { FILTER_WIDTH, FilterBar, FilterSelect } from "@/components/common/FilterBar";
import { Pagination } from "@/components/common/Pagination";
import { getFullName, normalizeText } from "@/lib/person";
import { tagStyle } from "@/lib/tags";
import { FormField, FormGroup } from "@/components/common/FormField";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "event-desc", label: "Newest event" },
  { value: "event-asc", label: "Oldest event" },
  { value: "title-asc", label: "Title A→Z" },
  { value: "added-desc", label: "Recently added" },
];

const StoryEditor = lazy(() => import("@/components/editor/StoryEditor").then(m => ({ default: m.StoryEditor })));

/** Whether the editor state holds any text or image: an untouched editor also reports a value. */
function hasContent(editorState: string): boolean {
  return /"text":"[^"]|"type":"image"/.test(editorState);
}

type SortKey = "event-asc" | "event-desc" | "title-asc" | "added-desc";

function sortStories(stories: Story[], sort: SortKey): Story[] {
  return [...stories].sort((a, b) => {
    switch (sort) {
      case "event-asc":  return (a.event_date ?? "9999").localeCompare(b.event_date ?? "9999");
      case "event-desc": return (b.event_date ?? "0000").localeCompare(a.event_date ?? "0000");
      case "title-asc":  return a.title.localeCompare(b.title);
      case "added-desc": return b.created_at.localeCompare(a.created_at);
      default: return 0;
    }
  });
}

export function StoriesTab({ treeId }: { treeId: string }) {
  const { treeSlug } = useParams<{ treeSlug: string }>();
  const { canEdit } = useTreeRole();
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sort,   setSort]   = useState<SortKey>("event-desc");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [personFilter, setPersonFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [title,         setTitle]         = useState("");
  const [editorContent, setEditorContent] = useState<string | null>(null);
  const [eventDate,     setEventDate]     = useState("");
  const [eventLocation, setEventLocation] = useState("");

  const { data, isLoading } = useQuery(storiesQuery(treeId));

  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));

  const { data: relationships = EMPTY_LIST } = useQuery(relationshipsQuery(treeId));

  const myPersonId = loadGraphSettings(treeId).myPersonId;

  const personMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of persons) {
      m.set(p.id, getFullName(p));
    }
    return m;
  }, [persons]);

  const { data: tags = EMPTY_LIST } = useQuery(tagsQuery(treeId));

  const tagMap = useMemo(() => {
    const m = new Map<string, { name: string; color: string | null }>();
    for (const t of tags) m.set(t.id, { name: t.name, color: t.color });
    return m;
  }, [tags]);

  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dirty = dialogOpen && !!(title || eventDate || eventLocation || (editorContent && hasContent(editorContent)));

  const closeDialog = () => {
    setDialogOpen(false);
    setTitle("");
    setEditorContent(null);
    setEventDate("");
    setEventLocation("");
  };

  const createMut = useTreeMutation(treeId, {
    mutationFn: () => {
      const personIds = editorContent ? extractMentionPersonIds(editorContent) : [];
      return createStory(treeId, {
        title,
        content: editorContent || undefined,
        event_date: eventDate || undefined,
        event_location: eventLocation || undefined,
        person_ids: personIds,
      });
    },
    onSuccess: () => closeDialog(),
    successMessage: "Story created",
  });

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: (id: string) => deleteStory(treeId, id),
    successMessage: "Story deleted",
  });

  const filtered = useMemo(() => {
    let items = data ?? [];
    const q = normalizeText(search.trim());
    if (q) items = items.filter(s => normalizeText(s.title).includes(q) || normalizeText(s.content ?? "").includes(q));
    if (tagFilter !== "all") items = items.filter(s => s.tag_ids.includes(tagFilter));
    if (personFilter !== "all") items = items.filter(s => s.person_ids.includes(personFilter));
    return sortStories(items, sort);
  }, [data, search, sort, tagFilter, personFilter]);

  const { pageItems, ...paging } = usePagination(filtered, 20, `${search}|${sort}|${tagFilter}|${personFilter}`);

  if (isLoading) return <StoryListSkeleton rows={5} />;

  return (
    <div className="space-y-3">
      <FilterBar
        search={search} onSearch={setSearch} placeholder="Search stories…"
        count={`${filtered.length} / ${data?.length ?? 0}`}
        action={canEdit && <Button onClick={() => setDialogOpen(true)}>+ New Story</Button>}
      >
        {tags.length > 0 && (
          <FilterSelect
            label="Tag" value={tagFilter} onChange={setTagFilter}
            options={[{ value: "all", label: "All tags" }, ...tags.map(t => ({
              value: t.id,
              label: (
                <span className="flex items-center gap-2 min-w-0">
                  {t.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.color }} />}
                  <span className="truncate">{t.name}</span>
                </span>
              ),
            }))]}
          />
        )}
        <PersonPicker
          persons={persons}
          value={personFilter === "all" ? null : personFilter}
          onSelect={p => setPersonFilter(p?.id ?? "all")}
          placeholder="All people"
          aria-label="Filter by person"
          className={personFilter === "all" ? FILTER_WIDTH : `${FILTER_WIDTH} bg-primary/10 text-primary`}
        />
        <FilterSelect label="Sort by" value={sort} onChange={setSort} options={SORT_OPTIONS} />
      </FilterBar>
      <Dialog open={dialogOpen} onOpenChange={o => { if (!o && dirty) setConfirmDiscard(true); else setDialogOpen(o); }}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Write a Story</DialogTitle></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
            <FormField label="Title"><Input value={title} onChange={e => setTitle(e.target.value)} required autoFocus /></FormField>
            <FormGroup label="Content">
              <Suspense fallback={<div className="min-h-[300px] rounded-lg border"><LoadingSpinner /></div>}>
                <StoryEditor
                  initialContent={null}
                  onChange={setEditorContent}
                  persons={persons}
                  treeId={treeId}
                  relationships={relationships}
                  myPersonId={myPersonId}
                />
              </Suspense>
            </FormGroup>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <FormField label="Event Date"><Input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} /></FormField>
              <FormField label="Location"><LocationInput value={eventLocation} onChange={(v) => setEventLocation(v)} /></FormField>
            </div>
            <Button type="submit" className="w-full" disabled={createMut.isPending}>{createMut.isPending ? "Saving…" : "Save Story"}</Button>
          </form>
        </DialogContent>
      </Dialog>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            {search || tagFilter !== "all" || personFilter !== "all" ? "No stories match your filters." : "No stories yet."}
          </p>
          {canEdit && !search && tagFilter === "all" && personFilter === "all" && (
            <button onClick={() => setDialogOpen(true)} className="text-sm text-primary hover:underline">
              + Write your first story
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {pageItems.map(s => (
            <div key={s.id} className="flex items-start gap-3 rounded-lg border px-4 py-3 hover:bg-muted/50 transition-colors">
              <div className="flex-1 min-w-0">
                <Link to={`/trees/${treeSlug}/stories/${s.id}`} className="font-medium text-sm hover:text-primary hover:underline">{s.title}</Link>
                <div className="flex gap-1.5 mt-1 flex-wrap">
                  {s.event_date     && <Badge variant="secondary" className="text-xs">{s.event_date.slice(0,4)}</Badge>}
                  {s.event_location && <Badge variant="outline"   className="text-xs">{s.event_location}</Badge>}
                  {s.tag_ids.map(tid => {
                    const tag = tagMap.get(tid);
                    if (!tag) return null;
                    return (
                      <span
                        key={`t-${tid}`}
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={tagStyle(tag.color)}
                      >
                        {tag.name}
                      </span>
                    );
                  })}
                  {s.person_ids.map(pid => {
                    const name = personMap.get(pid);
                    if (!name) return null;
                    return (
                      <Link key={`p-${pid}`} to={`/trees/${treeSlug}/people/${pid}`}>
                        <Badge variant="secondary" className="text-[11px] py-0.5 hover:bg-primary/10 cursor-pointer">{name}</Badge>
                      </Link>
                    );
                  })}
                </div>
              </div>
              {canEdit && <DeleteIcon onClick={() => setConfirmDeleteId(s.id)} disabled={deleteMut.isPending} />}
            </div>
          ))}
        </div>
      )}

      <Pagination {...paging} />

      <UnsavedChangesGuard when={dirty} />
      <ConfirmDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={closeDialog}
        title="Discard story?"
        message="What you have written will be lost."
        confirmLabel="Discard"
      />
      <ConfirmDialog
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => { if (confirmDeleteId) deleteMut.mutate(confirmDeleteId); }}
        title="Delete story?"
        message="This story will be moved to the trash."
        confirmLabel="Move to trash"
        isPending={deleteMut.isPending}
      />
    </div>
  );
}
