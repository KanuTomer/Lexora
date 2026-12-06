import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileFilters from "../components/FileFilters.jsx";
import FileList from "../components/files/FileList.jsx";
import { Alert, compactSelectClass } from "../components/ui/Field.jsx";
import { ListSkeleton, PageHeader } from "../components/ui/States.jsx";
import FileSort from "../components/FileSort.jsx";
import { useAcademic } from "../context/AcademicContext.jsx";
import { emptyPage, paginationProps, usePage, useSearch } from "../hooks/queries.js";

export default function SearchResultsPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q")?.trim() ?? "";
  const { subjects } = useAcademic();
  const [sortBy, setSortBy] = useState("relevance");
  const [fileType, setFileType] = useState("all");
  const [semesterId, setSemesterId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [limit, setLimit] = useState(10);
  const [page, setPage] = usePage(`${query}|${sortBy}|${fileType}|${semesterId}|${subjectId}|${limit}`);

  // Every semester the student can see, and the subjects of the chosen one (or all).
  const semesters = useMemo(
    () =>
      Array.from(new Map(subjects.filter((subject) => subject.semester).map((subject) => [subject.semesterId, subject.semester])).values()).sort(
        (a, b) => a.number - b.number,
      ),
    [subjects],
  );
  const subjectOptions = useMemo(
    () =>
      subjects
        .filter((subject) => !semesterId || subject.semesterId === semesterId)
        .sort((a, b) => (a.semester?.number ?? 0) - (b.semester?.number ?? 0) || a.subjectCode.localeCompare(b.subjectCode)),
    [semesterId, subjects],
  );

  const params = {
    q: query,
    page,
    limit,
    sort: sortBy,
    fileType: fileType === "all" ? undefined : fileType,
    semesterId: semesterId || undefined,
    subjectId: subjectId || undefined,
  };
  const searchQuery = useSearch(params, { enabled: Boolean(query) });
  const { data: files, meta } = (query && searchQuery.data) || emptyPage;
  const isLoading = searchQuery.isLoading;
  const error = searchQuery.isError ? "Failed to load search results" : "";
  const isFiltered = fileType !== "all" || semesterId || subjectId;

  function handleSemesterChange(nextSemesterId) {
    setSemesterId(nextSemesterId);
    // Keep the subject only if it belongs to the newly chosen semester.
    if (nextSemesterId && subjects.find((subject) => subject.id === subjectId)?.semesterId !== nextSemesterId) {
      setSubjectId("");
    }
  }

  function clearFilters() {
    setFileType("all");
    setSemesterId("");
    setSubjectId("");
  }

  return (
    <div>
      <Breadcrumb items={[{ label: "Search" }]} />
      <PageHeader
        title={query ? `Results for “${query}”` : "Search"}
        description={query && !isLoading ? `${meta.total} ${meta.total === 1 ? "file" : "files"} found` : "Search by title, subject code or contributor."}
        actions={<FileSort value={sortBy} onChange={setSortBy} withRelevance />}
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FileFilters activeFilter={fileType} onChange={setFileType} />
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={compactSelectClass}
            aria-label="Filter by semester"
            value={semesterId}
            onChange={(event) => handleSemesterChange(event.target.value)}
          >
            <option value="">All semesters</option>
            {semesters.map((semester) => (
              <option key={semester.id} value={semester.id}>
                Semester {semester.number}
              </option>
            ))}
          </select>
          <select
            className={`${compactSelectClass} max-w-[16rem]`}
            aria-label="Filter by subject"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
          >
            <option value="">All subjects</option>
            {subjectOptions.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.subjectCode} — {subject.subjectName}
              </option>
            ))}
          </select>
          {isFiltered ? (
            <button className="text-sm font-medium text-brand-700 hover:underline" type="button" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {error ? <Alert className="mb-4">{error}</Alert> : null}
      {isLoading ? (
        <ListSkeleton />
      ) : (
        <FileList
          emptyMessage={
            !query
              ? "Type in the search box to find files."
              : isFiltered
                ? "No files match that search with these filters. Try clearing them."
                : "No files match that search. Try a subject code or a shorter term."
          }
          files={files}
          highlight={query}
          pagination={paginationProps(meta, setPage, setLimit)}
        />
      )}
    </div>
  );
}
