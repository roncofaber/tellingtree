import type { components } from "@/api/schema";

/** Request and response bodies, generated from the API by `npm run generate:api`. */
export type Schemas = components["schemas"];

export type User = Schemas["UserResponse"];
export type UserPreferences = Schemas["UserPreferences"];
export type Token = Schemas["Token"];

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  skip: number;
  limit: number;
}

export interface ApiError {
  detail: string | { code?: string; message?: string } | { msg: string }[];
}
