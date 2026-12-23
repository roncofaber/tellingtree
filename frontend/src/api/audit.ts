import { apiClient } from "./client";
import type { Schemas } from "@/types/api";

export type AuditEntry = Schemas["AuditLogResponse"];

export function listAuditLogs(treeId: string, limit = 20) {
  return apiClient.get<AuditEntry[]>(`/trees/${treeId}/audit`, { limit: String(limit) });
}
