import { apiClient, authFetch } from "./client";
import type { Schemas, Token, User, UserPreferences } from "@/types/api";

export function register(data: Schemas["UserCreate"]) {
  return apiClient.post<User>("/auth/register", data);
}

export type InviteValidation = Schemas["RegistrationInvitePublic"];

export function validateRegistrationInvite(token: string) {
  return apiClient.post<InviteValidation>("/auth/registration-invites/validate", { token });
}

export function login(data: Schemas["LoginRequest"]) {
  return apiClient.post<Token>("/auth/login", data);
}

export function logout() {
  return apiClient.post<void>("/auth/logout");
}

export function getMe() {
  return apiClient.get<User>("/users/me");
}

export function updateMe(data: Schemas["UserUpdate"]) {
  return apiClient.put<User>("/users/me", data);
}

export function changePassword(data: Schemas["PasswordChange"]) {
  return apiClient.put<void>("/users/me/password", data);
}

export function deleteAccount(data: Schemas["AccountDelete"]) {
  return apiClient.delete<void>("/users/me", data);
}

export function uploadAvatar(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiClient.upload<User>("/users/me/avatar", formData);
}

export function deleteAvatar() {
  return apiClient.delete<User>("/users/me/avatar");
}

export function updatePreferences(data: UserPreferences) {
  return apiClient.patch<User>("/users/me/preferences", data);
}

export async function fetchAvatarBlob(userId: string): Promise<string> {
  const resp = await authFetch(`/users/${userId}/avatar`);
  if (!resp.ok) throw new Error("Failed to fetch avatar");
  const blob = await resp.blob();
  return URL.createObjectURL(blob);
}
