import { useCallback, useState } from "react";

import { useAsync, type AsyncState } from "./useAsync";
import { PAGE_SIZE, type PageOpts } from "../lib/paging";

export interface PagedState<T> extends AsyncState<T[]> {
  /** Zero-based page index. */
  page: number;
  hasPrev: boolean;
  hasNext: boolean;
  next: () => void;
  prev: () => void;
}

/**
 * Pages a list endpoint. `fetchPage` must be a stable (useCallback'd) function
 * taking {limit, offset}. A full page implies there may be a next one (the API
 * returns no total count), so `hasNext` is true exactly when the page is full.
 */
export function usePagedList<T>(
  fetchPage: (opts: PageOpts) => Promise<T[]>,
  pageSize: number = PAGE_SIZE,
): PagedState<T> {
  const [page, setPage] = useState(0);
  const offset = page * pageSize;

  const load = useCallback(
    () => fetchPage({ limit: pageSize, offset }),
    [fetchPage, pageSize, offset],
  );
  const state = useAsync(load);

  const hasNext = (state.data?.length ?? 0) === pageSize;
  const hasPrev = page > 0;
  const next = useCallback(() => setPage((p) => p + 1), []);
  const prev = useCallback(() => setPage((p) => Math.max(0, p - 1)), []);

  return { ...state, page, hasPrev, hasNext, next, prev };
}
