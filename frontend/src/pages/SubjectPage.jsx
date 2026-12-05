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
import { emptyPage, paginationProps, useFiles, usePage } from "../hooks/queries.js";

export default function SubjectPage() {
  const { subjectId } = useParams();
  const [activeTab, setActiveTab] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [limit, setLimit] = useState(10);
  const [page, setPage] = usePage(`${subjectId}|${activeTab}|${sortBy}|${limit}`);
  const filesQuery = useFiles({
    subjectId,
    page,
    limit,
    fileType: activeTab === "all" ? undefined : activeTab,
    sort: sortBy,
  });
  const { data: files, meta } = filesQuery.data ?? emptyPage;
  const error = filesQuery.isError ? "Failed to load files" : "";
  const { subjects, isLoadingSubjects, setSelectedSemesterId } = useAcademic();
  const subject = subjects.find((item) => item.id === subjectId) ?? null;
  const uploadLink = `/upload?subjectId=${subjectId}`;

  useEffect(() => {
    if (subject?.semesterId) {
      setSelectedSemesterId(subject.semesterId);
    }
  }, [setSelectedSemesterId, subject?.semesterId]);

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
      {error ? <Alert className="mb-4">{error}</Alert> : null}
      {filesQuery.isLoading || isLoadingSubjects ? (
        <ListSkeleton />
      ) : (
        <FileList
          files={files}
          emptyMessage={activeTab === "all" ? "No files in this subject yet. Be the first to share one." : "No files of this type yet."}
          emptyAction={<Button to={uploadLink} size="sm">Upload a file</Button>}
          pagination={paginationProps(meta, setPage, setLimit)}
          variant="subject"
        />
      )}
    </div>
  );
}
