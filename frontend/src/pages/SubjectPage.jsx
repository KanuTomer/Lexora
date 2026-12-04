import { Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileFilters from "../components/FileFilters.jsx";
import FileList from "../components/files/FileList.jsx";
import FileSort from "../components/FileSort.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { ListSkeleton, PageHeader, Skeleton } from "../components/ui/States.jsx";
import { useAcademic } from "../context/AcademicContext.jsx";
import { useBookmarks } from "../hooks/useBookmarks.js";
import { deleteFile, getFilesBySubject, updateFile } from "../services/api.js";

export default function SubjectPage() {
  const { subjectId } = useParams();
  const [activeTab, setActiveTab] = useState("all");
  const [files, setFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const { subjects, isLoadingSubjects, setSelectedSemesterId } = useAcademic();
  const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();
  const subject = subjects.find((item) => item.id === subjectId) ?? null;
  const uploadLink = `/upload?subjectId=${subjectId}`;

  useEffect(() => {
    if (subject?.semesterId) {
      setSelectedSemesterId(subject.semesterId);
    }
  }, [setSelectedSemesterId, subject?.semesterId]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, limit, sortBy, subjectId]);

  useEffect(() => {
    async function loadFiles() {
      try {
        setError("");
        setIsLoading(true);
        const result = await getFilesBySubject(subjectId, {
          page,
          limit,
          fileType: activeTab === "all" ? undefined : activeTab,
          sort: sortBy,
        });
        setFiles(result.data);
        setMeta(result.meta);
      } catch (loadError) {
        console.error("Failed to fetch subject files", loadError);
        setError("Failed to load files");
      } finally {
        setIsLoading(false);
      }
    }

    loadFiles();
  }, [activeTab, limit, page, sortBy, subjectId]);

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
    <div>
      <Breadcrumb
        items={[
          { label: `Semester ${subject?.semester?.number ?? ""}` },
          { label: subject?.subjectCode ?? "Subject" },
        ]}
      />
      <PageHeader
        title={subject?.subjectName ?? (isLoadingSubjects ? <Skeleton className="h-7 w-64" /> : "Subject")}
        description={subject ? `${meta.total} ${meta.total === 1 ? "file" : "files"}` : undefined}
        actions={
          <Button to={uploadLink}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload here
          </Button>
        }
      >
        <p className="mb-1 font-mono text-sm font-medium text-brand-700">{subject?.subjectCode}</p>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FileFilters activeFilter={activeTab} onChange={setActiveTab} />
        <FileSort value={sortBy} onChange={setSortBy} />
      </div>
      {error || bookmarkError ? <Alert className="mb-4">{error || bookmarkError}</Alert> : null}
      {isLoading || isLoadingSubjects ? (
        <ListSkeleton />
      ) : (
        <FileList
          bookmarkedIds={bookmarkedIds}
          files={files}
          onDownload={handleDownload}
          onUpdateFile={handleUpdateFile}
          onDeleteFile={handleDeleteFile}
          onToggleBookmark={toggleBookmark}
          emptyMessage={activeTab === "all" ? "No files in this subject yet. Be the first to share one." : "No files of this type yet."}
          emptyAction={<Button to={uploadLink} size="sm">Upload a file</Button>}
          pagination={{
            page: meta.page,
            limit: meta.limit,
            total: meta.total,
            totalPages: meta.totalPages,
            onPageChange: setPage,
            onLimitChange: setLimit,
          }}
          variant="subject"
        />
      )}
    </div>
  );
}
