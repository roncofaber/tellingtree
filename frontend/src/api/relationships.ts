import { apiClient } from "./client";
import type { Schemas, PaginatedResponse } from "@/types/api";
import type { Relationship } from "@/types/relationship";

export function listRelationships(treeId: string, skip = 0, limit = 20) {
  return apiClient.get<PaginatedResponse<Relationship>>(
    `/trees/${treeId}/relationships`,
    { skip: String(skip), limit: String(limit) }
  );
}

export function createRelationship(
  treeId: string,
  data: Schemas["RelationshipCreate"]
) {
  return apiClient.post<Relationship>(`/trees/${treeId}/relationships`, data);
}

export function getRelationship(treeId: string, relId: string) {
  return apiClient.get<Relationship>(
    `/trees/${treeId}/relationships/${relId}`
  );
}

export function updateRelationship(
  treeId: string,
  relId: string,
  data: Schemas["RelationshipUpdate"]
) {
  return apiClient.put<Relationship>(
    `/trees/${treeId}/relationships/${relId}`,
    data
  );
}

export function deleteRelationship(treeId: string, relId: string) {
  return apiClient.delete<void>(`/trees/${treeId}/relationships/${relId}`);
}

export function listPersonRelationships(treeId: string, personId: string) {
  return apiClient.get<Relationship[]>(
    `/trees/${treeId}/persons/${personId}/relationships`
  );
}
