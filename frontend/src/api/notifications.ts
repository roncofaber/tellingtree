import { apiClient } from "./client";
import type { Schemas } from "@/types/api";

export type Notification = Schemas["NotificationResponse"];

export function listNotifications(unread = false, limit = 30) {
  return apiClient.get<Notification[]>("/notifications", {
    unread: String(unread),
    limit: String(limit),
  });
}

export function getUnreadCount() {
  return apiClient.get<{ count: number }>("/notifications/count");
}

export function markRead(id: string) {
  return apiClient.post<void>(`/notifications/${id}/read`);
}

export function markAllRead() {
  return apiClient.post<void>("/notifications/read-all");
}
