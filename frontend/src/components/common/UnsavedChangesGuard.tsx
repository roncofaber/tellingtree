import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";

/** Asks before leaving the page, by link, back button or closing the tab, while there are unsaved changes. */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    when && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!when) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [when]);

  return (
    <ConfirmDialog
      open={blocker.state === "blocked"}
      // ConfirmDialog also calls onClose after confirming
      onClose={() => { if (blocker.state === "blocked") blocker.reset(); }}
      onConfirm={() => blocker.proceed?.()}
      title="Discard changes?"
      message="Your unsaved changes will be lost."
      confirmLabel="Discard"
    />
  );
}
