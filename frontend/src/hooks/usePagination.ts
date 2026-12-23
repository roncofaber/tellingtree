import { useState } from "react";

export interface PageState {
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
}

/** One page of a list. Returns to the first page when resetKey changes and never goes past the last page. */
export function usePagination<T>(items: readonly T[], pageSize: number, resetKey: string): PageState & { pageItems: T[] } {
  const [state, setState] = useState({ key: resetKey, page: 0 });
  const totalPages = Math.ceil(items.length / pageSize);
  const page = state.key === resetKey ? Math.min(state.page, Math.max(0, totalPages - 1)) : 0;
  return {
    page,
    totalPages,
    setPage: next => setState({ key: resetKey, page: next }),
    pageItems: items.slice(page * pageSize, (page + 1) * pageSize),
  };
}
