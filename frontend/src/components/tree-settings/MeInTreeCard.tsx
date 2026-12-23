import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { PersonPicker } from "@/components/common/PersonPicker";
import { SectionCard } from "@/components/common/SectionCard";
import { Button } from "@/components/ui/button";
import { useGraphSettings } from "@/hooks/useGraphSettings";
import { EMPTY_LIST } from "@/lib/constants";
import { getFullName } from "@/lib/person";
import { personsQuery } from "@/lib/queries";

/** A personal choice, used by the graph and by mentions in stories. */
export function MeInTreeCard({ treeId }: { treeId: string }) {
  const { data: persons = EMPTY_LIST } = useQuery(personsQuery(treeId));
  const [graphSettings, updateGraphSettings] = useGraphSettings(treeId);
  const me = persons.find(p => p.id === graphSettings.myPersonId);

  return (
    <SectionCard title="You in this tree" className="space-y-2">
      {graphSettings.myPersonId && (
        <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2">
          <div className="text-sm">
            <span className="text-muted-foreground">Set as me:</span>{" "}
            <span className="font-medium">{me ? getFullName(me) : "Unknown"}</span>
          </div>
          <Button size="sm" variant="ghost"
            onClick={() => updateGraphSettings({ myPersonId: null })}>
            Clear
          </Button>
        </div>
      )}
      <PersonPicker
        persons={persons}
        onSelect={p => {
          if (!p) return;
          updateGraphSettings({ myPersonId: p.id, defaultRootPersonId: p.id });
          toast.success(`You are now ${getFullName(p)}`);
        }}
        placeholder={graphSettings.myPersonId ? "Change…" : "Search by name to set as me…"}
      />
      <p className="text-xs text-muted-foreground">Used as the graph's default center and to power @me / @mom / @dad shortcuts in stories.</p>
    </SectionCard>
  );
}
