import { BookOpen, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import FileFilters from "../components/FileFilters.jsx";
import FileList from "../components/files/FileList.jsx";
import FileSort from "../components/FileSort.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { EmptyState, ListSkeleton, PageHeader, Skeleton } from "../components/ui/States.jsx";
import { useAcademic } from "../context/AcademicContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useBookmarks } from "../hooks/useBookmarks.js";
import { deleteFile, getFiles, updateFile } from "../services/api.js";

function SubjectTiles({ subjects, isLoading }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-24 rounded-xl" />
        ))}
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No subjects for this semester"
        description="Your programme has no subjects set up here yet. Ask a moderator or admin to add them."
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {subjects.map((subject) => {
        const count = subject._count?.files ?? 0;
        return (
          <Link
            key={subject.id}
            to={`/subjects/${subject.id}`}
            className="group rounded-xl border border-line bg-canvas p-3 shadow-card sm:p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-pop"
          >
            <span className="block truncate font-mono text-xs font-medium text-brand-700">{subject.subjectCode}</span>
            <span className="mt-1 line-clamp-2 block text-sm font-medium leading-snug text-ink group-hover:text-brand-800 sm:text-base">
              {subject.subjectName}
            </span>
            <span className="mt-2 block text-xs text-muted">
              {count} {count === 1 ? "file" : "files"}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export default function Dashboard() {
  const [files, setFiles] = useState([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const { currentUser } = useAuth();
  const { selectedCourse, selectedSemester, selectedSemesterId, semesterSubjects, isLoadingSubjects, subjectError } = useAcademic();
  const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();
  const firstName = (currentUser?.name || currentUser?.username || "").split(" ")[0];

  useEffect(() => {
    setPage(1);
  }, [activeFilter, limit, selectedSemesterId, sortBy]);

  useEffect(() => {
    if (isLoadingSubjects || !selectedSemesterId) {
      setFiles([]);
      return;
    }

    async function loadSemesterFiles() {
      try {
        setError("");
        setIsLoadingFiles(true);
        const result = await getFiles({
          page,
          limit,
          semesterId: selectedSemesterId,
          fileType: activeFilter === "all" ? undefined : activeFilter,
          sort: sortBy,
        });
        setFiles(result.data);
        setMeta(result.meta);
      } catch (loadError) {
        console.error("Failed to fetch files", loadError);
        setError("Failed to load files");
      } finally {
        setIsLoadingFiles(false);
      }
    }

    loadSemesterFiles();
  }, [activeFilter, isLoadingSubjects, limit, page, selectedSemesterId, sortBy]);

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
    setMeta((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={firstName ? `Hi, ${firstName}` : "Dashboard"}
        description={
          selectedSemester
            ? `${selectedCourse?.name ?? "Your programme"} · Semester ${selectedSemester.number}`
            : "Your semester at a glance"
        }
        actions={
          <Button to="/upload">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload a file
          </Button>
        }
      />

      {subjectError || error || bookmarkError ? <Alert>{subjectError || error || bookmarkError}</Alert> : null}

      <section aria-labelledby="subjects-heading">
        <h2 id="subjects-heading" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          Subjects this semester
        </h2>
        <SubjectTiles subjects={semesterSubjects} isLoading={isLoadingSubjects} />
      </section>

      <section aria-labelledby="files-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="files-heading" className="text-sm font-semibold uppercase tracking-wide text-muted">
            {sortBy === "downloads" ? "Most downloaded" : "Latest files"}
          </h2>
          <FileSort value={sortBy} onChange={setSortBy} />
        </div>
        <div className="mb-4">
          <FileFilters activeFilter={activeFilter} onChange={setActiveFilter} />
        </div>
        {isLoadingSubjects || isLoadingFiles ? (
          <ListSkeleton />
        ) : (
          <FileList
            bookmarkedIds={bookmarkedIds}
            files={files}
            onDownload={handleDownload}
            onUpdateFile={handleUpdateFile}
            onDeleteFile={handleDeleteFile}
            onToggleBookmark={toggleBookmark}
            emptyMessage="Nobody has shared anything for this semester yet."
            emptyAction={<Button to="/upload" size="sm">Upload the first file</Button>}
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
      </section>
    </div>
  );
}
