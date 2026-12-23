import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { updatePerson } from "@/api/persons";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { FlexDateInput } from "@/components/common/FlexDateInput";
import { FormField, FormGroup } from "@/components/common/FormField";
import { LocationInput } from "@/components/common/LocationInput";
import { QualifierSelect } from "@/components/common/QualifierSelect";
import { SectionCard } from "@/components/common/SectionCard";
import { UnsavedChangesGuard } from "@/components/common/UnsavedChangesGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTreeMutation } from "@/hooks/useTreeMutation";
import { type DatePrecision, effectivePrecision } from "@/lib/dates";
import { getErrorMessage } from "@/lib/errors";
import { getFullName } from "@/lib/person";
import { queryKeys } from "@/lib/queryKeys";
import type { Person } from "@/types/person";

type FormState = {
  given_name: string; family_name: string; maiden_name: string; nickname: string;
  birth_date: string; birth_date_qualifier: string; birth_date_2: string;
  birth_date_precision: DatePrecision; birth_date_2_precision: DatePrecision; birth_date_original: string;
  death_date: string; death_date_qualifier: string; death_date_2: string;
  death_date_precision: DatePrecision; death_date_2_precision: DatePrecision; death_date_original: string;
  birth_location: string; birth_place_id: string | null;
  death_location: string; death_place_id: string | null;
  gender: string; is_living: "" | "true" | "false";
  occupation: string; nationalities: string; education: string; bio: string;
};

function precisionOf(date: string | null, qualifier: string | null, precision: DatePrecision | null) {
  return date ? effectivePrecision(date, qualifier, precision) : "day";
}

function toForm(person: Person): FormState {
  return {
    given_name: person.given_name || "", family_name: person.family_name || "",
    maiden_name: person.maiden_name || "", nickname: person.nickname || "",
    birth_date: person.birth_date || "", birth_date_qualifier: person.birth_date_qualifier || "exact", birth_date_2: person.birth_date_2 || "",
    birth_date_precision: precisionOf(person.birth_date, person.birth_date_qualifier, person.birth_date_precision),
    birth_date_2_precision: precisionOf(person.birth_date_2, person.birth_date_qualifier, person.birth_date_2_precision),
    birth_date_original: person.birth_date_original || "",
    death_date: person.death_date || "", death_date_qualifier: person.death_date_qualifier || "exact", death_date_2: person.death_date_2 || "",
    death_date_precision: precisionOf(person.death_date, person.death_date_qualifier, person.death_date_precision),
    death_date_2_precision: precisionOf(person.death_date_2, person.death_date_qualifier, person.death_date_2_precision),
    death_date_original: person.death_date_original || "",
    birth_location: person.birth_location || "", birth_place_id: person.birth_place_id ?? null,
    death_location: person.death_location || "", death_place_id: person.death_place_id ?? null,
    gender: person.gender || "", is_living: person.is_living === true ? "true" : person.is_living === false ? "false" : "",
    occupation: person.occupation || "", nationalities: person.nationalities?.join(", ") || "",
    education: person.education || "", bio: person.bio || "",
  };
}

export function PersonEditForm({ treeId, person, onClose }: { treeId: string; person: Person; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [initialForm] = useState(() => toForm(person));
  const [form, setForm] = useState(initialForm);
  const [cancelDirtyOpen, setCancelDirtyOpen] = useState(false);
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const updateMut = useTreeMutation(treeId, {
    mutationFn: () => updatePerson(treeId, person.id, {
      ...form,
      // empty strings are invalid for date fields - convert to null
      birth_date:          form.birth_date          || null,
      birth_date_precision: form.birth_date ? form.birth_date_precision : null,
      birth_date_2_precision: form.birth_date_qualifier === "between" && form.birth_date_2 ? form.birth_date_2_precision : null,
      // With a date, the server drops the imported text when the date changes
      birth_date_original:  form.birth_date ? undefined : form.birth_date_original || null,
      birth_date_2:        form.birth_date_qualifier === "between" ? form.birth_date_2 || null : null,
      death_date:          form.death_date          || null,
      death_date_precision: form.death_date ? form.death_date_precision : null,
      death_date_2_precision: form.death_date_qualifier === "between" && form.death_date_2 ? form.death_date_2_precision : null,
      // With a date, the server drops the imported text when the date changes
      death_date_original:  form.death_date ? undefined : form.death_date_original || null,
      death_date_2:        form.death_date_qualifier === "between" ? form.death_date_2 || null : null,
      is_living:           form.is_living === "true" ? true : form.is_living === "false" ? false : null,
      nationalities:       form.nationalities ? form.nationalities.split(",").map(s => s.trim()).filter(Boolean) : null,
    }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.tree.person(treeId, person.id), updated);
      onClose();
    },
    successMessage: "Changes saved",
  });

  return (
    <div className="h-full overflow-auto">
    <div className="space-y-4 max-w-5xl mx-auto w-full">
      {/* Sticky top bar */}
      <div className="flex items-center justify-between sticky top-0 bg-background py-2 z-10 border-b">
        <p className="font-semibold">Editing {getFullName(person)}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => {
            if (dirty) setCancelDirtyOpen(true);
            else onClose();
          }}>Cancel</Button>
          <Button size="sm" disabled={updateMut.isPending} onClick={() => updateMut.mutate()}>{updateMut.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </div>

      {/* Names */}
      <SectionCard title="Names">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <FormField label="First Name" small><Input value={form.given_name} onChange={set("given_name")} /></FormField>
          <FormField label="Last Name" small><Input value={form.family_name} onChange={set("family_name")} /></FormField>
          <FormField label="Maiden / Birth Name" small><Input value={form.maiden_name} onChange={set("maiden_name")} placeholder="Birth surname" /></FormField>
          <FormField label="Nickname" small><Input value={form.nickname} onChange={set("nickname")} placeholder='e.g. "Bud"' /></FormField>
        </div>
      </SectionCard>

      {/* Dates & places */}
      <SectionCard title="Dates & Places">
        <div className="space-y-3">
          <FormGroup label="Birth Date" small>
            <div className="flex flex-wrap gap-2">
              <QualifierSelect value={form.birth_date_qualifier} onChange={(v) => setForm(f => ({ ...f, birth_date_qualifier: v }))} />
              <FlexDateInput date={form.birth_date} precision={form.birth_date_precision} onChange={(d, p) => setForm(f => ({ ...f, birth_date: d, birth_date_precision: p }))} />
            </div>
            {form.birth_date_qualifier === "between" && <FlexDateInput date={form.birth_date_2} precision={form.birth_date_2_precision} onChange={(d, p) => setForm(f => ({ ...f, birth_date_2: d, birth_date_2_precision: p }))} />}
            {!form.birth_date && form.birth_date_original && (
              <p className="text-xs text-muted-foreground">
                Recorded as "{form.birth_date_original}"{" "}
                <button type="button" className="text-primary hover:underline" onClick={() => setForm(f => ({ ...f, birth_date_original: "" }))}>Clear</button>
              </p>
            )}
          </FormGroup>
          <FormField label="Birth Location" small>
            <LocationInput value={form.birth_location} onChange={(v, pid) => setForm(f => ({ ...f, birth_location: v, birth_place_id: pid }))} />
          </FormField>
          <div className="space-y-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_living === "false"}
                onChange={e => setForm(f => e.target.checked
                  ? { ...f, is_living: "false" }
                  : { ...f, is_living: "", death_date: "", death_date_2: "", death_date_original: "", death_date_qualifier: "exact", death_location: "", death_place_id: null }
                )}
                className="rounded"
              />
              <span className="text-xs font-medium">Deceased</span>
            </label>
          </div>
          {form.is_living === "false" && (
            <>
              <FormGroup label="Death Date" small>
                <div className="flex flex-wrap gap-2">
                  <QualifierSelect value={form.death_date_qualifier} onChange={(v) => setForm(f => ({ ...f, death_date_qualifier: v }))} />
                  <FlexDateInput date={form.death_date} precision={form.death_date_precision} onChange={(d, p) => setForm(f => ({ ...f, death_date: d, death_date_precision: p }))} />
                </div>
                {form.death_date_qualifier === "between" && <FlexDateInput date={form.death_date_2} precision={form.death_date_2_precision} onChange={(d, p) => setForm(f => ({ ...f, death_date_2: d, death_date_2_precision: p }))} />}
                {!form.death_date && form.death_date_original && (
                  <p className="text-xs text-muted-foreground">
                    Recorded as "{form.death_date_original}"{" "}
                    <button type="button" className="text-primary hover:underline" onClick={() => setForm(f => ({ ...f, death_date_original: "" }))}>Clear</button>
                  </p>
                )}
              </FormGroup>
              <FormField label="Death Location" small>
                <LocationInput value={form.death_location} onChange={(v, pid) => setForm(f => ({ ...f, death_location: v, death_place_id: pid }))} />
              </FormField>
            </>
          )}
        </div>
      </SectionCard>

      {/* Identity */}
      <SectionCard title="Identity">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <FormField label="Sex" small>
            <Select value={form.gender} onValueChange={(v) => { if (v !== null) setForm(f => ({ ...f, gender: v })); }}>
              <SelectTrigger className="w-full"><span className={form.gender ? undefined : "text-muted-foreground"}>{form.gender ? form.gender.charAt(0).toUpperCase() + form.gender.slice(1) : "Select sex"}</span></SelectTrigger>
              <SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem><SelectItem value="other">Other</SelectItem><SelectItem value="unknown">Unknown</SelectItem></SelectContent>
            </Select>
          </FormField>
          <FormField label="Occupation" small><Input value={form.occupation} onChange={set("occupation")} /></FormField>
          <FormField label="Nationalities" small><Input value={form.nationalities} onChange={set("nationalities")} placeholder="e.g. Italian, French" /></FormField>
          <FormField label="Education" small className="col-span-2"><Input value={form.education} onChange={set("education")} /></FormField>
        </div>
      </SectionCard>

      {/* Bio */}
      <SectionCard title="Bio">
        <Textarea value={form.bio} onChange={set("bio")} rows={5} placeholder="Life story, notes, context…" />
      </SectionCard>

      {updateMut.error && <p className="text-sm text-destructive">{getErrorMessage(updateMut.error)}</p>}
    </div>
    <UnsavedChangesGuard when={dirty} />
    <ConfirmDialog
      open={cancelDirtyOpen}
      onClose={() => setCancelDirtyOpen(false)}
      onConfirm={() => { setCancelDirtyOpen(false); onClose(); }}
      title="Discard changes?"
      message="Your unsaved changes will be lost."
      confirmLabel="Discard"
      destructive
    />
    </div>
  );
}
