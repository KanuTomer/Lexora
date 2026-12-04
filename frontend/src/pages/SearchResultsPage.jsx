import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileList from "../components/files/FileList.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { ListSkeleton, PageHeader } from "../components/ui/States.jsx";
import FileSort from "../components/FileSort.jsx";
import { useBookmarks } from "../hooks/useBookmarks.js";
import { deleteFile, searchFiles, updateFile } from "../services/api.js";

export default function SearchResultsPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";
  const [files, setFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();

  useEffect(() => {
    setPage(1);
  }, [limit, query, sortBy]);

  useEffect(() => {
    async function loadResults() {
      if (!query) {
        setFiles([]);
        setMeta({ total: 0, page: 1, limit, totalPages: 1 });
        return;
      }

      try {
        setError("");
        setIsLoading(true);
        const result = await searchFiles({ q: query, page, limit, sort: sortBy });
        setFiles(result.data);
        setMeta(result.meta);
      } catch (loadError) {
        console.error("Failed to search files", loadError);
        setError("Failed to load search results");
      } finally {
        setIsLoading(false);
      }
    }

    loadResults();
  }, [limit, page, query, sortBy]);

  function handleDownload(updatedFile) {
    setFiles((currentFiles) =>
      currentFiles.map((file) => (file.id === updatedFile.id ? updatedFile : file)),
    );
  }

  async function handleUpdateFile(fileId, payload) {
    const updatedFile = await updateFile(fileId, payload);
    setFiles((currentFiles) =>
      currentFiles.map((file) => (file.id === updatedFile.id ? updatedFile : file)),
    );
  }

  async function handleDeleteFile(fileId) {
    await deleteFile(fileId);
    setFiles((currentFiles) => currentFiles.filter((file) => file.id !== fileId));
  }

  return (
    <div>
      <Breadcrumb items={[{ label: "Search" }]} />
      <PageHeader
        title={query ? `Results for “${query}”` : "Search"}
        description={query && !isLoading ? `${meta.total} ${meta.total === 1 ? "file" : "files"} found` : "Search by title, subject code or contributor."}
        actions={<FileSort value={sortBy} onChange={setSortBy} />}
      />

      {error || bookmarkError ? <Alert className="mb-4">{error || bookmarkError}</Alert> : null}
      {isLoading ? (
        <ListSkeleton />
      ) : (
        <FileList
          bookmarkedIds={bookmarkedIds}
          emptyMessage={query ? "No files match that search. Try a subject code or a shorter term." : "Type in the search box to find files."}
          files={files}
          onDownload={handleDownload}
          onUpdateFile={handleUpdateFile}
          onDeleteFile={handleDeleteFile}
          onToggleBookmark={toggleBookmark}
          pagination={{
            page: meta.page,
            limit: meta.limit,
            total: meta.total,
            totalPages: meta.totalPages,
            onPageChange: setPage,
            onLimitChange: setLimit,
          }}
        />
      )}
    </div>
  );
}
