import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useFeedback } from "../components/ui/Feedback.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getBookmarkedFiles, toggleBookmark as toggleBookmarkRequest } from "../services/api.js";

const noFiles = [];

// Bookmarks live in the query cache, so every list on the page shares one copy.
// Toggling updates the star at once and rolls back if the request fails.
export function useBookmarks() {
  const { currentUser } = useAuth();
  const { toast } = useFeedback();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["bookmarks"],
    queryFn: getBookmarkedFiles,
    enabled: Boolean(currentUser),
  });
  const bookmarkedFiles = query.data ?? noFiles;
  const bookmarkedIds = useMemo(() => new Set(bookmarkedFiles.map((file) => file.id)), [bookmarkedFiles]);

  const mutation = useMutation({
    mutationFn: (file) => toggleBookmarkRequest(file.id),
    onMutate: async (file) => {
      await queryClient.cancelQueries({ queryKey: ["bookmarks"] });
      const previous = queryClient.getQueryData(["bookmarks"]);
      queryClient.setQueryData(["bookmarks"], (current = []) =>
        current.some((item) => item.id === file.id) ? current.filter((item) => item.id !== file.id) : [file, ...current],
      );
      return { previous };
    },
    onError: (error, file, context) => {
      console.error("Failed to toggle bookmark", error);
      queryClient.setQueryData(["bookmarks"], context?.previous);
      toast("Could not update the bookmark.", { tone: "error" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  return {
    bookmarkedFiles,
    bookmarkedIds,
    bookmarkError: query.isError ? "Failed to load bookmarks" : "",
    isLoadingBookmarks: query.isLoading,
    toggleBookmark: mutation.mutate,
  };
}
