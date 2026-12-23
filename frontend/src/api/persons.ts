import { apiClient } from "./client";
import type { PaginatedResponse, Schemas } from "@/types/api";
import type { Person, PersonSummary } from "@/types/person";

export function listPersons(treeId: string, skip = 0, limit = 20) {
  return apiClient.get<PaginatedResponse<PersonSummary>>(
    `/trees/${treeId}/persons`,
    { skip: String(skip), limit: String(limit) }
  );
}

export function createPerson(treeId: string, data: Schemas["PersonCreate"]) {
  return apiClient.post<Person>(`/trees/${treeId}/persons`, data);
}

export function getPerson(treeId: string, personId: string) {
  return apiClient.get<Person>(`/trees/${treeId}/persons/${personId}`);
}

export function updatePerson(treeId: string, personId: string, data: Schemas["PersonUpdate"]) {
  return apiClient.put<Person>(`/trees/${treeId}/persons/${personId}`, data);
}

export function deletePerson(treeId: string, personId: string) {
  return apiClient.delete<void>(`/trees/${treeId}/persons/${personId}`);
}

export function getPersonNetwork(treeId: string, personId: string) {
  return apiClient.get<Person[]>(`/trees/${treeId}/persons/${personId}/network`);
}

export function mergePersons(treeId: string, keeperId: string, duplicateId: string) {
  return apiClient.post<Person>(`/trees/${treeId}/persons/${keeperId}/merge`, {
    merge_person_id: duplicateId,
  });
}
