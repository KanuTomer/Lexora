import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Every cached list that can contain files: file listings, search results, bookmarks.
const fileListKeys = [["files"], ["search"], ["bookmarks"]];

// Replace one file wherever it is cached (a new download count, for instance).
export function patchCachedFile(updatedFile) {
  const patch = (files) => files.map((file) => (file.id === updatedFile.id ? { ...file, ...updatedFile } : file));
  for (const queryKey of fileListKeys) {
    queryClient.setQueriesData({ queryKey }, (data) => {
      if (Array.isArray(data)) return patch(data);
      if (Array.isArray(data?.data)) return { ...data, data: patch(data.data) };
      return data;
    });
  }
}

// After files are added, edited or removed: refetch lists, subject counts and profile stats.
export function invalidateFileData() {
  for (const queryKey of [...fileListKeys, ["subjects"], ["profile"], ["moderation"]]) {
    queryClient.invalidateQueries({ queryKey });
  }
}
