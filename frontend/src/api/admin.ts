import { apiClient } from "./client";
import type { Schemas, User } from "@/types/api";

export type RegistrationInvite = Schemas["AdminInviteResponse"];

export type AdminStats = Schemas["AdminStats"];

export type AdminUser = Schemas["AdminUserResponse"];

export type AdminTree = Schemas["AdminTreeResponse"];

export function getAdminStats() {
  return apiClient.get<AdminStats>("/admin/stats");
}

export function listRegistrationInvites() {
  return apiClient.get<RegistrationInvite[]>("/admin/registration-invites");
}

export function createRegistrationInvite(data: Schemas["RegistrationInviteCreate"]) {
  return apiClient.post<RegistrationInvite>("/admin/registration-invites", data);
}

export function revokeRegistrationInvite(inviteId: string) {
  return apiClient.delete<void>(`/admin/registration-invites/${inviteId}`);
}

export function listAllUsers() {
  return apiClient.get<AdminUser[]>("/admin/users");
}

export function listAllTrees() {
  return apiClient.get<AdminTree[]>("/admin/trees");
}

export function approveUser(userId: string) {
  return apiClient.put<User>(`/admin/users/${userId}/approve`, {});
}

export function rejectUser(userId: string) {
  return apiClient.put<User>(`/admin/users/${userId}/reject`, {});
}

export function promoteUser(userId: string) {
  return apiClient.put<User>(`/admin/users/${userId}/promote`, {});
}

export function demoteUser(userId: string) {
  return apiClient.put<User>(`/admin/users/${userId}/demote`, {});
}

export function generateResetToken(userId: string) {
  return apiClient.post<{ url: string }>(`/admin/users/${userId}/reset-token`, {});
}

export function deleteUser(userId: string) {
  return apiClient.delete<void>(`/admin/users/${userId}`);
}
