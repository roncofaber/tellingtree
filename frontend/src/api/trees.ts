import { apiClient } from "./client";
import type { Schemas, PaginatedResponse } from "@/types/api";
import type { MemberRole, Tree, TreeMember } from "@/types/tree";

export function listTrees(skip = 0, limit = 1000) {
  return apiClient.get<PaginatedResponse<Tree>>("/trees", {
    skip: String(skip),
    limit: String(limit),
  });
}

export function createTree(data: Schemas["TreeCreate"]) {
  return apiClient.post<Tree>("/trees", data);
}

export function getTree(treeId: string) {
  return apiClient.get<Tree>(`/trees/${treeId}`);
}

export function updateTree(
  treeId: string,
  data: Schemas["TreeUpdate"]
) {
  return apiClient.put<Tree>(`/trees/${treeId}`, data);
}

export function deleteTree(treeId: string) {
  return apiClient.delete<void>(`/trees/${treeId}`);
}

export function transferTree(treeId: string, newOwnerId: string) {
  return apiClient.put<Tree>(`/trees/${treeId}/transfer`, {
    new_owner_id: newOwnerId,
  });
}

export function listMembers(treeId: string) {
  return apiClient.get<TreeMember[]>(`/trees/${treeId}/members`);
}

export function addMember(
  treeId: string,
  data: Schemas["TreeMemberCreate"]
) {
  return apiClient.post<TreeMember>(`/trees/${treeId}/members`, data);
}

export function updateMember(treeId: string, userId: string, role: MemberRole) {
  return apiClient.put<TreeMember>(`/trees/${treeId}/members/${userId}`, {
    role,
  });
}

export function removeMember(treeId: string, userId: string) {
  return apiClient.delete<void>(`/trees/${treeId}/members/${userId}`);
}

export type SearchResult = Schemas["SearchResult"];

export function searchTree(treeSlug: string, q: string) {
  return apiClient.get<SearchResult[]>(`/trees/${treeSlug}/search`, { q });
}
