import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EMPTY_LIST } from "@/lib/constants";
import { personsQuery, relationshipsQuery, storyQuery, tagsQuery, treePlacesQuery, treeQuery } from "@/lib/queries";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { updateStory, deleteStory, addTagToStory, removeTagFromStory } from "@/api/stories";
import { createTag, updateTag, deleteTag } from "@/api/tags";
import { useTreeRole } from "@/hooks/useTreeRole";
import { UnsavedChangesGuard } from "@/components/common/UnsavedChangesGuard";
import { queryKeys } from "@/lib/queryKeys";
import { formatDateRange } from "@/lib/dates";
import { loadGraphSettings } from "@/lib/graphSettings";
import { tagStyle } from "@/lib/tags";
import { Link } from "react-router-dom";
import { Plus, X, Pencil, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { ErrorMessage } from "@/components/common/ErrorMessage";
import { PageHeader } from "@/components/common/PageHeader";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { extractMentionPersonIds } from "@/components/editor/storyContent";
import { StoryAttachments } from "@/components/tree/StoryAttachments";
import { StoryRenderer } from "@/components/editor/StoryRenderer";
import { LocationInput } from "@/components/common/LocationInput";
import { getFullName } from "@/lib/person";
import { FormField, FormGroup } from "@/components/common/FormField";

const StoryEditor = lazy(() => import("@/components/editor/StoryEditor").then(m => ({ default: m.StoryEditor })));

function LinkedPeople({ treeId, treeSlug, personIds }: { treeId: string; treeSlug: string; personIds: string[] }) {
  const { data } = useQuery(personsQuery(treeId));
  const persons = (data ?? []).filter(p => personIds.includes(p.id));
  if (!persons.length) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">People in this story</h3>
      <div className="flex flex-wrap gap-2">
        {persons.map(p => {
          const name = getFullName(p);
          return (
            <Link key={p.id} to={`/trees/${treeSlug}/people/${p.id}`}>
              <Badge variant="secondary" className="hover:bg-primary/10 cursor-pointer">{name}</Badge>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

const TAG_COLORS = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"];

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex gap-1.5">
      {TAG_COLORS.map(c => (
        <button
          key={c}
          type="button"
          className={`w-5 h-5 rounded-full border-2 transition-all ${c === value ? "border-foreground scale-110" : "border-transparent hover:scale-105"}`}
          style={{ backgroundColor: c }}
          onClick={e => { e.stopPropagation(); onChange(c); }}
        />
      ))}
    </div>
  );
}

function StoryTags({ treeId, storyId, tagIds, canEdit }: { treeId: string; storyId: string; tagIds: string[]; canEdit: boolean }) {
  const [showAdd, setShowAdd] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0]);
  const [editingTag, setEditingTag] = useState<{ id: string; name: string; color: string } | null>(null);
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: allTags } = useQuery(tagsQuery(treeId));

  const assignedTags = useMemo(() =>
    (allTags ?? []).filter(t => tagIds.includes(t.id)),
    [allTags, tagIds]
  );

  const availableTags = useMemo(() =>
    (allTags ?? []).filter(t => !tagIds.includes(t.id)),
    [allTags, tagIds]
  );

  const filteredAvailable = useMemo(() => {
    const q = newTagName.trim().toLowerCase();
    if (!q) return availableTags;
    return availableTags.filter(t => t.name.toLowerCase().includes(q));
  }, [availableTags, newTagName]);

  const addMut = useTreeMutation(treeId, {
    mutationFn: (tagId: string) => addTagToStory(treeId, storyId, tagId),
  });

  const removeMut = useTreeMutation(treeId, {
    mutationFn: (tagId: string) => removeTagFromStory(treeId, storyId, tagId),
  });

  const createAndAddMut = useTreeMutation(treeId, {
    mutationFn: async () => {
      const tag = await createTag(treeId, { name: newTagName.trim(), color: newTagColor });
      await addTagToStory(treeId, storyId, tag.id);
      return tag;
    },
    onSuccess: () => {
      setNewTagName("");
      setShowAdd(false);
    },
  });

  const updateTagMut = useTreeMutation(treeId, {
    mutationFn: () => {
      if (!editingTag) throw new Error("No tag");
      return updateTag(treeId, editingTag.id, { name: editingTag.name, color: editingTag.color });
    },
    onSuccess: () => setEditingTag(null),
    successMessage: "Tag updated",
  });

  const deleteTagMut = useTreeMutation(treeId, {
    mutationFn: (tagId: string) => deleteTag(treeId, tagId),
    onSuccess: () => setEditingTag(null),
    successMessage: "Tag deleted",
  });

  const handleAddExisting = (tagId: string) => {
    addMut.mutate(tagId);
    setNewTagName("");
    setShowAdd(false);
  };

  const exactMatch = (allTags ?? []).some(t => t.name.toLowerCase() === newTagName.trim().toLowerCase());
  const canCreate = newTagName.trim().length > 0 && !exactMatch;

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</h3>

      {/* Editing a tag */}
      {editingTag && (
        <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <Input
              value={editingTag.name}
              onChange={e => setEditingTag({ ...editingTag, name: e.target.value })}
              className="h-7 text-xs flex-1"
            />
            <Button size="sm" className="h-7 px-2" onClick={() => updateTagMut.mutate()} disabled={!editingTag.name.trim()}>
              <Check className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="destructive" className="h-7 px-2" onClick={() => setConfirmDeleteTagId(editingTag.id)} disabled={deleteTagMut.isPending}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditingTag(null)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <ColorPicker value={editingTag.color} onChange={c => setEditingTag({ ...editingTag, color: c })} />
        </div>
      )}

      {/* Assigned tags */}
      <div className="flex flex-wrap gap-1.5 items-center">
        {assignedTags.map(tag => (
          <span
            key={tag.id}
            className={`inline-flex items-center gap-1 rounded-full pl-2.5 ${canEdit ? "pr-1" : "pr-2.5"} py-0.5 text-xs font-medium group`}
            style={tagStyle(tag.color)}
          >
            {tag.name}
            {canEdit && <><button
              onClick={() => setEditingTag({ id: tag.id, name: tag.name, color: tag.color ?? TAG_COLORS[0] })}
              className="rounded-full p-0.5 opacity-0 group-hover:opacity-100 hover:bg-black/10 transition-all"
              title="Edit tag"
            >
              <Pencil className="h-2.5 w-2.5" />
            </button>
            <button
              onClick={() => removeMut.mutate(tag.id)}
              className="rounded-full p-0.5 opacity-0 group-hover:opacity-100 hover:bg-black/10 transition-all"
              title="Remove tag"
            >
              <X className="h-3 w-3" />
            </button></>}
          </span>
        ))}

        {/* Add tag */}
        {!canEdit ? null : !showAdd ? (
          <button
            onClick={() => { setShowAdd(true); setTimeout(() => inputRef.current?.focus(), 50); }}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-muted-foreground/30 px-2 py-0.5 text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors"
          >
            <Plus className="h-3 w-3" /> Add tag
          </button>
        ) : (
          <div className="relative">
            <Input
              ref={inputRef}
              value={newTagName}
              onChange={e => setNewTagName(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Escape") { setShowAdd(false); setNewTagName(""); }
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (filteredAvailable.length > 0) handleAddExisting(filteredAvailable[0].id);
                  else if (canCreate) createAndAddMut.mutate();
                }
              }}
              placeholder="Type tag name…"
              className="h-7 w-44 text-xs"
              autoComplete="off"
            />
            {(filteredAvailable.length > 0 || canCreate) && newTagName.trim() && (
              <div className="absolute z-50 mt-1 w-64 max-w-[calc(100vw-2rem)] rounded-lg border bg-popover shadow-lg overflow-hidden">
                {filteredAvailable.slice(0, 5).map(tag => (
                  <button
                    key={tag.id}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-left hover:bg-muted transition-colors"
                    onClick={() => handleAddExisting(tag.id)}
                  >
                    {tag.color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />}
                    {tag.name}
                  </button>
                ))}
                {canCreate && (
                  <div className="border-t px-3 py-2 space-y-2">
                    <button
                      className="flex w-full items-center gap-2 text-sm text-left text-primary hover:underline"
                      onClick={() => createAndAddMut.mutate()}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create "{newTagName.trim()}"
                    </button>
                    <ColorPicker value={newTagColor} onChange={setNewTagColor} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmDeleteTagId !== null}
        onClose={() => setConfirmDeleteTagId(null)}
        onConfirm={() => { if (confirmDeleteTagId) deleteTagMut.mutate(confirmDeleteTagId); setConfirmDeleteTagId(null); }}
        title="Delete tag?"
        message="This tag will be permanently removed from all stories in this tree."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}

export function StoryDetailPage() {
  const { treeSlug, storyId } = useParams<{ treeSlug: string; storyId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { canEdit } = useTreeRole();
  const [editing, setEditing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [initialEdit, setInitialEdit] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [form, setForm] = useState({
    title: "",
    event_date: "",
    event_end_date: "",
    event_location: "",
  });
  const [editorContent, setEditorContent] = useState<string | null>(null);
  const [contentEdited, setContentEdited] = useState(false);

  const { data: tree } = useQuery(treeQuery(treeSlug));

  const treeId = tree?.id;
  const base = `/trees/${treeSlug}`;

  const { data: story, isLoading, error } = useQuery(storyQuery(treeId, storyId));

  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));

  const { data: places = EMPTY_LIST } = useQuery(treePlacesQuery(treeId));

  const { data: relationships = EMPTY_LIST } = useQuery(relationshipsQuery(treeId));

  const myPersonId = treeId ? loadGraphSettings(treeId).myPersonId : null;

  const updateMut = useTreeMutation(treeId, {
    mutationFn: () => {
      // Only follow mentions added or removed in this edit: people can also be linked without a mention
      const before = new Set(extractMentionPersonIds(story?.content ?? ""));
      const after = new Set(extractMentionPersonIds(editorContent ?? ""));
      const personIds = [...new Set([
        ...(story?.person_ids ?? []).filter(id => !before.has(id) || after.has(id)),
        ...[...after].filter(id => !before.has(id) && persons.some(p => p.id === id)),
      ])];
      return updateStory(treeId!, storyId!, {
        title: form.title,
        content: editorContent || null,
        event_date: form.event_date || null,
        event_end_date: form.event_end_date || null,
        event_location: form.event_location || null,
        person_ids: personIds,
      });
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.tree.story(treeId, storyId), updated);
      setEditing(false);
    },
    successMessage: "Story saved",
  });

  const deleteMut = useTreeMutation(treeId, {
    mutationFn: () => deleteStory(treeId!, storyId!),
    onSuccess: () => navigate(base),
    successMessage: "Story deleted",
  });

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message="Story not found" />;
  if (!story) return null;

  const dirty = editing && (contentEdited || JSON.stringify(form) !== initialEdit);

  const startEdit = () => {
    const initial = {
      title: story.title,
      event_date: story.event_date || "",
      event_end_date: story.event_end_date || "",
      event_location: story.event_location || "",
    };
    setForm(initial);
    setInitialEdit(JSON.stringify(initial));
    setEditorContent(story.content);
    setContentEdited(false);
    setEditing(true);
  };

  return (
    <div className="h-full overflow-auto">
    <div className="space-y-4 max-w-4xl mx-auto w-full">
      <PageHeader items={[
        { label: "Dashboard",           href: "/dashboard" },
        { label: tree?.name ?? "Tree",  href: base },
        { label: "Stories",             href: `${base}/stories` },
        { label: story.title },
      ]} />

      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMut.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </FormField>

          <FormGroup label="Content">
            <Suspense fallback={<div className="min-h-[300px] rounded-lg border"><LoadingSpinner /></div>}>
              <StoryEditor
                initialContent={story.content}
                onChange={(content) => {
                  setContentEdited(true);
                  setEditorContent(content);
                }}
                persons={persons}
                treeId={treeId}
                relationships={relationships}
                myPersonId={myPersonId}
              />
            </Suspense>
          </FormGroup>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <FormField label="Start Date">
              <Input type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
            </FormField>
            <FormField label="End Date">
              <Input type="date" value={form.event_end_date} onChange={(e) => setForm({ ...form, event_end_date: e.target.value })} />
            </FormField>
            <FormField label="Location">
              <LocationInput value={form.event_location} onChange={(v) => setForm({ ...form, event_location: v })} placeholder="Search for a location…" />
            </FormField>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={updateMut.isPending}>Save</Button>
            <Button type="button" variant="outline" onClick={() => { if (dirty) setConfirmDiscard(true); else setEditing(false); }}>Cancel</Button>
          </div>

          {/* Attachments (edit mode) */}
          {treeId && storyId && (
            <StoryAttachments treeId={treeId} storyId={storyId} editable />
          )}
          <UnsavedChangesGuard when={dirty} />
          <ConfirmDialog
            open={confirmDiscard}
            onClose={() => setConfirmDiscard(false)}
            onConfirm={() => setEditing(false)}
            title="Discard changes?"
            message="Your unsaved changes will be lost."
            confirmLabel="Discard"
          />
        </form>
      ) : (
        <>
          {/* Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">{story.title}</h1>
              {canEdit && <div className="flex gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={startEdit}>Edit</Button>
                <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)} disabled={deleteMut.isPending}>Delete</Button>
              </div>}
            </div>
            {(story.event_date || story.event_location) && (
              <div className="flex gap-2 flex-wrap">
                {story.event_date && <Badge variant="secondary">{formatDateRange(story.event_date, story.event_end_date)}</Badge>}
                {story.event_location && <Badge variant="outline">{story.event_location}</Badge>}
              </div>
            )}
          </div>

          <ConfirmDialog
            open={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            onConfirm={() => deleteMut.mutate()}
            title={`Delete "${story.title}"?`}
            message="This story will be moved to the trash."
            confirmLabel="Move to trash"
            isPending={deleteMut.isPending}
          />

          {/* Divider */}
          <div className="border-t" />

          {/* Body */}
          <div className="prose prose-sm max-w-none py-2">
            <StoryRenderer key={story.updated_at} content={story.content} persons={persons} places={places ?? undefined} treeSlug={treeSlug!} />
          </div>

          {/* Attachments */}
          {treeId && storyId && (
            <StoryAttachments treeId={treeId} storyId={storyId} />
          )}

          {/* Divider */}
          {(story.tag_ids.length > 0 || story.person_ids.length > 0 || treeId) && <div className="border-t" />}

          {/* Metadata: tags + people */}
          <div className="space-y-4">
            {treeId && storyId && (
              <StoryTags treeId={treeId} storyId={storyId} tagIds={story.tag_ids} canEdit={canEdit} />
            )}
            {story.person_ids.length > 0 && (
              <LinkedPeople treeId={treeId!} treeSlug={treeSlug!} personIds={story.person_ids} />
            )}
          </div>
        </>
      )}
    </div>
    </div>
  );
}
