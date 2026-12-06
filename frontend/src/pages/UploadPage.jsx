import { CloudUpload, FileText, X } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import { fileTypeMeta } from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import { useFeedback } from "../components/ui/Feedback.jsx";
import { Alert, Field, inputClass, selectClass } from "../components/ui/Field.jsx";
import { PageHeader } from "../components/ui/States.jsx";
import { cx } from "../components/ui/cx.js";
import { formatBytes, uploadAccept } from "../components/files/fileUtils.js";
import { useAcademic } from "../context/AcademicContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { invalidateFileData } from "../lib/queryClient.js";
import { uploadFile } from "../services/api.js";

const maxFileSize = 10 * 1024 * 1024;
// Browsers report Office and ZIP types inconsistently, so check the extension here;
// the server checks the file's contents.
const allowedExtensions = /\.(pdf|png|jpe?g|docx|pptx|zip)$/i;

function titleFromFilename(name) {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
}

export default function UploadPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { toast } = useFeedback();
  const { subjects, isLoadingSubjects, subjectError } = useAcademic();
  const [searchParams, setSearchParams] = useSearchParams();
  const subjectId = searchParams.get("subjectId") ?? "";
  const [title, setTitle] = useState("");
  const [fileType, setFileType] = useState("notes");
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const isTrusted = currentUser?.uploadPrivilege === "trusted";
  const isSubmitting = progress !== null;

  const selectedSubject = subjects.find((subject) => subject.id === subjectId);
  const subjectsBySemester = Array.from(
    subjects.reduce((groups, subject) => {
      const number = subject.semester?.number ?? 0;
      groups.set(number, [...(groups.get(number) ?? []), subject]);
      return groups;
    }, new Map()),
  )
    .sort(([a], [b]) => a - b)
    .map(([number, items]) => [number, [...items].sort((a, b) => a.subjectCode.localeCompare(b.subjectCode))]);

  function handleSubjectChange(nextSubjectId) {
    setSearchParams(nextSubjectId ? { subjectId: nextSubjectId } : {}, { replace: true });
  }

  function chooseFile(nextFile) {
    if (!nextFile) {
      return;
    }
    if (!allowedExtensions.test(nextFile.name)) {
      setError("Upload a PDF, PNG, JPG, DOCX, PPTX or ZIP file.");
      return;
    }
    if (nextFile.size > maxFileSize) {
      setError("That file is too large. The limit is 10 MB.");
      return;
    }
    setError("");
    setFile(nextFile);
    setTitle((current) => current || titleFromFilename(nextFile.name));
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!subjectId) {
      setError("Choose a subject before uploading.");
      return;
    }
    if (!file || !title.trim()) {
      setError("Add a title and choose a file.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title.trim());
    formData.append("subjectId", subjectId);
    formData.append("fileType", fileType);

    try {
      setProgress(0);
      await uploadFile(formData, { onProgress: setProgress });
      invalidateFileData();
      toast(isTrusted ? "File uploaded and live." : "File uploaded. A moderator will review it; you can follow its status on your profile.");
      navigate(`/subjects/${subjectId}`);
    } catch (uploadError) {
      console.error("Upload failed", uploadError);
      setError(uploadError.response?.data?.message ?? "Upload failed. Please try again.");
      setProgress(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Breadcrumb items={[{ label: "Upload" }]} />
      <PageHeader
        title="Upload a file"
        description={
          selectedSubject
            ? `To ${selectedSubject.subjectCode} — ${selectedSubject.subjectName}`
            : "Share notes, assignments, test papers or syllabi with your class."
        }
      />

      <form className="space-y-5 rounded-xl border border-line bg-canvas p-5 shadow-card sm:p-6" onSubmit={handleSubmit}>
        {error || subjectError ? <Alert>{error || subjectError}</Alert> : null}
        {!isTrusted ? (
          <Alert tone="warning">
            New uploads from your account are reviewed by a moderator before other students can see them. After 3 approved uploads you can publish straight away.
          </Alert>
        ) : null}

        <div
          className={cx(
            "relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
            isDragging ? "border-brand-500 bg-brand-50" : "border-line bg-surface/60 hover:border-brand-300",
          )}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {file ? (
            <div className="flex w-full items-center gap-3 text-left">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                <p className="text-xs text-muted">{formatBytes(file.size)}</p>
              </div>
              {!isSubmitting ? (
                <Button variant="ghost" size="sm" onClick={() => setFile(null)} aria-label="Remove file">
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <CloudUpload className="h-8 w-8 text-brand-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">Drag a file here, or</p>
              <Button className="mt-2" variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                Choose a file
              </Button>
              <p className="mt-2 text-xs text-muted">PDF, PNG, JPG, DOCX, PPTX or ZIP, up to 10 MB</p>
            </>
          )}
          <input
            ref={inputRef}
            id="file"
            className="sr-only"
            type="file"
            accept={uploadAccept}
            onChange={(event) => {
              chooseFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>

        <Field label="Subject" htmlFor="subject">
          <select
            id="subject"
            className={selectClass}
            value={subjectId}
            disabled={isLoadingSubjects}
            onChange={(event) => handleSubjectChange(event.target.value)}
          >
            <option value="">{isLoadingSubjects ? "Loading subjects…" : "Select a subject"}</option>
            {subjectsBySemester.map(([number, items]) => (
              <optgroup key={number} label={number ? `Semester ${number}` : "Other"}>
                {items.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.subjectCode} — {subject.subjectName}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>

        <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
          <Field label="Title" htmlFor="title">
            <input
              id="title"
              className={inputClass}
              placeholder="Unit 2 transaction management notes"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field label="Category" htmlFor="type">
            <select id="type" className={selectClass} value={fileType} onChange={(event) => setFileType(event.target.value)}>
              {Object.entries(fileTypeMeta).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {isSubmitting ? (
          <div className="space-y-1.5" role="status">
            <div className="h-2 overflow-hidden rounded-full bg-brand-100">
              <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-muted">{progress < 100 ? `Uploading… ${progress}%` : "Processing…"}</p>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-line pt-5">
          <Button variant="secondary" onClick={() => navigate(-1)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            <CloudUpload className="h-4 w-4" aria-hidden="true" />
            {isSubmitting ? "Uploading…" : "Upload"}
          </Button>
        </div>
      </form>
    </div>
  );
}
