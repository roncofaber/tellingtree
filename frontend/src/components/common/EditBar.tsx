import { PageTitle } from "@/components/common/Page";
import { Button } from "@/components/ui/button";

/** Title, Cancel and Save of an edit form. It stays in view while the form scrolls. */
export function EditBar({ title, saving, onCancel }: { title: string; saving: boolean; onCancel: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-background py-2">
      <PageTitle>{title}</PageTitle>
      <div className="flex gap-2 shrink-0">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
      </div>
    </div>
  );
}
