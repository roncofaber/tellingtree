import { apiClient, authFetch } from "./client";
import type { Schemas } from "@/types/api";
import type { Place } from "@/types/place";

export function searchPlaces(q: string): Promise<Place[]> {
  return apiClient.get<Place[]>("/places/search", { q });
}

export function getPlace(placeId: string): Promise<Place> {
  return apiClient.get<Place>(`/places/${placeId}`);
}

export function createPlace(data: Schemas["PlaceCreate"]): Promise<Place> {
  return apiClient.post<Place>("/places", data);
}

export function updatePlace(placeId: string, data: Schemas["PlaceUpdate"]): Promise<Place> {
  return apiClient.put<Place>(`/places/${placeId}`, data);
}

export function deletePlace(placeId: string): Promise<void> {
  return apiClient.delete<void>(`/places/${placeId}`);
}

export function listTreePlaces(treeId: string): Promise<Place[]> {
  return apiClient.get<Place[]>(`/trees/${treeId}/places`);
}

export type PlacePersonRef = Schemas["PlacePersonRef"];

export type PlaceDetail = Schemas["PlaceDetailResponse"];

export function listTreePlaceDetails(treeId: string): Promise<PlaceDetail[]> {
  return apiClient.get<PlaceDetail[]>(`/trees/${treeId}/places/details`);
}

export interface BatchGeocodeEvent {
  phase: "geocoding" | "done";
  current?: number;
  total?: number;
  location?: string;
  status?: "linked" | "no_match" | "error";
  display_name?: string;
  linked?: number;
  failed?: number;
}

export function resetTreeGeocoding(treeId: string): Promise<{ cleared: number }> {
  return apiClient.post<{ cleared: number }>(`/trees/${treeId}/places/reset-geocoding`, {});
}

export async function batchGeocode(
  treeId: string,
  onProgress: (event: BatchGeocodeEvent) => void,
): Promise<void> {
  const resp = await authFetch(`/trees/${treeId}/places/geocode-all`, { method: "POST" });

  if (!resp.ok) throw new Error("Batch geocode failed");

  const reader = resp.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      if (line.trim()) onProgress(JSON.parse(line));
    }
  }
}
