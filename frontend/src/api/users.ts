import { apiClient } from "./client";
import type { Schemas } from "@/types/api";

export type UserLookup = Schemas["UserLookupResponse"];

export function lookupUser(username: string) {
  return apiClient.get<UserLookup>(`/users/lookup?username=${encodeURIComponent(username)}`);
}
