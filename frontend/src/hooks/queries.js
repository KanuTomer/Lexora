import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { getFiles, searchFiles } from "../services/api.js";

export const emptyPage = { data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 1 } };

// A page number that drops back to 1 whenever resetKey changes (a new filter, sort or
// page size), in the same render, so the old page is never fetched for the new filter.
export function usePage(resetKey) {
  const [state, setState] = useState({ resetKey, page: 1 });
  const page = state.resetKey === resetKey ? state.page : 1;
  const setPage = useCallback((next) => setState({ resetKey, page: next }), [resetKey]);
  return [page, setPage];
}

// Paged file listing. Earlier pages stay on screen while the next one loads, and a
// response for an outdated filter can never replace the current one.
export function useFiles(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["files", params],
    queryFn: ({ signal }) => getFiles(params, { signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSearch(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["search", params],
    queryFn: ({ signal }) => searchFiles(params, { signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

// Props for FileList's pagination from a paged query result.
export function paginationProps(meta, setPage, setLimit) {
  return {
    page: meta.page,
    limit: meta.limit,
    total: meta.total,
    totalPages: meta.totalPages,
    onPageChange: setPage,
    onLimitChange: setLimit,
  };
}
