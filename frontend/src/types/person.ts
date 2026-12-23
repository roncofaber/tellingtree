import type { Schemas } from "./api";

export type Person = Schemas["PersonResponse"];
/** A person as listed: no biography or education, only whether there is a biography. */
export type PersonSummary = Schemas["PersonSummary"];
