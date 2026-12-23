import { apiClient } from "./client";
import type { Schemas } from "@/types/api";

export type Invite = Schemas["InviteResponse"];

export type InviteInfo = Schemas["InviteInfo"];

export function createInvite(treeId: string, data: Schemas["InviteCreate"] = {}): Promise<Invite> {
  return apiClient.post<Invite>(`/trees/${treeId}/invites`, data);
}

export function listInvites(treeId: string): Promise<Invite[]> {
  return apiClient.get<Invite[]>(`/trees/${treeId}/invites`);
}

export function revokeInvite(treeId: string, inviteId: string): Promise<void> {
  return apiClient.delete<void>(`/trees/${treeId}/invites/${inviteId}`);
}

export function getInviteInfo(token: string): Promise<InviteInfo> {
  return apiClient.post<InviteInfo>("/invite/info", { token });
}

export function acceptInvite(token: string): Promise<void> {
  return apiClient.post<void>("/invite/accept", { token });
}
