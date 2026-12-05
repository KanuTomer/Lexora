import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileList from "../components/files/FileList.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { ListSkeleton, PageHeader } from "../components/ui/States.jsx";
import FileSort from "../components/FileSort.jsx";
import { emptyPage, paginationProps, usePage, useSearch } from "../hooks/queries.js";

export default function SearchResultsPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";
  const [sortBy, setSortBy] = useState("relevance");
  const [limit, setLimit] = useState(10);
  const [page, setPage] = usePage(`${query}|${sortBy}|${limit}`);
  const searchQuery = useSearch({ q: query, page, limit, sort: sortBy }, { enabled: Boolean(query) });
  const { data: files, meta } = (query && searchQuery.data) || emptyPage;
  const isLoading = searchQuery.isLoading;
  const error = searchQuery.isError ? "Failed to load search results" : "";

  return (
    <div>
      <Breadcrumb items={[{ label: "Search" }]} />
      <PageHeader
        title={query ? `Results for “${query}”` : "Search"}
        description={query && !isLoading ? `${meta.total} ${meta.total === 1 ? "file" : "files"} found` : "Search by title, subject code or contributor."}
        actions={<FileSort value={sortBy} onChange={setSortBy} withRelevance />}
      />

      {error ? <Alert className="mb-4">{error}</Alert> : null}
      {isLoading ? (
        <ListSkeleton />
      ) : (
        <FileList
          emptyMessage={query ? "No files match that search. Try a subject code or a shorter term." : "Type in the search box to find files."}
          files={files}
          pagination={paginationProps(meta, setPage, setLimit)}
        />
      )}
    </div>
  );
}
