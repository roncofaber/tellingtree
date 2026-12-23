import { useState } from "react";

/** Page index that returns to the first page when resetKey changes and never exceeds the last page. */
export function usePage(resetKey: string, totalPages: number) {
  const [state, setState] = useState({ key: resetKey, page: 0 });
  const page = state.key === resetKey ? Math.min(state.page, Math.max(0, totalPages - 1)) : 0;
  const setPage = (next: number | ((page: number) => number)) =>
    setState({ key: resetKey, page: typeof next === "function" ? next(page) : next });
  return [page, setPage] as const;
}
