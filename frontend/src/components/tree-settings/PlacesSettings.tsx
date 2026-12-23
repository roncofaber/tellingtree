import { useState } from "react";
import { toast } from "sonner";
import { resetTreeGeocoding } from "@/api/places";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PlacesManageTab } from "@/components/places/PlacesManageTab";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTreeMutation } from "@/hooks/useTreeMutation";

export function PlacesSettings({ treeId }: { treeId: string }) {
  const [confirmReset, setConfirmReset] = useState(false);

  const resetGeocodingMut = useTreeMutation(treeId, {
    mutationFn: () => resetTreeGeocoding(treeId),
    onSuccess: ({ cleared }) => {
      toast.success(`Cleared ${cleared} place link${cleared !== 1 ? "s" : ""}`);
    },
  });

  return (
    <>
      <Card>
        <CardHeader><CardTitle className="text-base">Reset geocoding</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Clear all place links from persons so you can re-geocode everything from scratch.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={resetGeocodingMut.isPending}
            onClick={() => setConfirmReset(true)}
          >
            Reset all geocoding…
          </Button>
        </CardContent>
      </Card>
      <PlacesManageTab treeId={treeId} />
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => resetGeocodingMut.mutate()}
        title="Reset all geocoding?"
        message="This clears every place link from all persons in this tree. You'll need to re-geocode them. The places themselves are kept."
        confirmLabel="Reset geocoding"
        destructive
        isPending={resetGeocodingMut.isPending}
      />
    </>
  );
}
