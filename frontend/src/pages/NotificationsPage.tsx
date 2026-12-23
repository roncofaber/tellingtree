import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { notificationsQuery, treesQuery } from "@/lib/queries";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { markAllRead, markRead, type Notification } from "@/api/notifications";
import { formatRelativeTime } from "@/lib/dates";
import { queryKeys } from "@/lib/queryKeys";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { PageHeader } from "@/components/common/PageHeader";
import { Page, PageTitle } from "@/components/common/Page";
import { EmptyState } from "@/components/common/EmptyState";

export function NotificationsPage() {
  const navigate = useNavigate();

  const { data: notifications, isLoading } = useQuery(notificationsQuery(100));

  const { data: trees } = useQuery(treesQuery());

  const markReadMut = useMutation({
    mutationFn: (id: string) => markRead(id),
    meta: { invalidates: [queryKeys.notifications.all()] },
  });

  const markAllMut = useMutation({
    mutationFn: markAllRead,
    meta: { invalidates: [queryKeys.notifications.all()] },
  });

  // Clear the badge automatically when the page is opened.
  useEffect(() => {
    markAllMut.mutate();
  }, []); // eslint-disable-line

  const handleClick = (n: Notification) => {
    if (!n.read_at) markReadMut.mutate(n.id);
    if (!n.tree_id) {
      if (n.type === "user_pending_approval") navigate("/admin");
      else if (n.type === "account_approved") navigate("/dashboard");
      return;
    }
    const slug = trees?.find((t: { id: string; slug: string }) => t.id === n.tree_id)?.slug;
    if (!slug || !n.entity_id) return;
    if (n.entity_type === "person") navigate(`/trees/${slug}/people/${n.entity_id}`);
    else if (n.entity_type === "story") navigate(`/trees/${slug}/stories/${n.entity_id}`);
  };

  const unreadCount = (notifications ?? []).filter(n => !n.read_at).length;

  return (
    <Page width="narrow">
      <PageHeader items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Notifications" }]} />
      <PageTitle>Notifications</PageTitle>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
        </p>
        {unreadCount > 0 && (
          <Button variant="outline" onClick={() => markAllMut.mutate()} disabled={markAllMut.isPending}>
            <Check />
            Mark all read
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : !notifications?.length ? (
        <EmptyState>No notifications yet.</EmptyState>
      ) : (
        <div className="border rounded-lg overflow-hidden divide-y">
          {notifications.map(n => (
            <div key={n.id} className={`flex items-start transition-colors hover:bg-muted ${!n.read_at ? "bg-primary/5" : ""}`}>
              <button onClick={() => handleClick(n)} className="flex flex-1 min-w-0 items-start gap-3 px-4 py-3.5 text-left text-sm">
                {!n.read_at && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                <div className={`min-w-0 flex-1 ${n.read_at ? "pl-5" : ""}`}>
                  <p className={`leading-snug ${!n.read_at ? "font-medium" : "text-muted-foreground"}`}>{n.message}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{formatRelativeTime(n.created_at)}</p>
                </div>
              </button>
              {!n.read_at && (
                <Button
                  variant="ghost" size="icon-sm" className="m-2" aria-label="Mark as read" title="Mark as read"
                  disabled={markReadMut.isPending} onClick={() => markReadMut.mutate(n.id)}
                >
                  <Check />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
