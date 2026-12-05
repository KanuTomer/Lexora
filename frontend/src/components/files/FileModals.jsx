import { ExternalLink, FileText } from "lucide-react";
import { useState } from "react";
import { getPreviewKind, reportReasons } from "./fileUtils.js";
import { fileTypeMeta } from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import { Alert, Field, inputClass, selectClass } from "../ui/Field.jsx";
import Modal from "../ui/Modal.jsx";
import { cx } from "../ui/cx.js";

export function FilePreviewModal({ file, onClose, onOpen }) {
  const kind = getPreviewKind(file?.fileUrl);
  const subtitle = file?.subject ? [file.subject.subjectCode, file.subject.subjectName].filter(Boolean).join(" · ") : undefined;

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title={file?.title}
      description={subtitle}
      size="xl"
      bodyClassName="bg-surface p-0 sm:p-4"
      headerActions={
        file ? (
          <Button variant="secondary" size="sm" onClick={() => onOpen(file)}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Open in new tab</span>
          </Button>
        ) : null
      }
    >
      {file && kind === "pdf" ? (
        <iframe title={file.title} src={`${file.fileUrl}#toolbar=0`} className="h-[70vh] w-full bg-canvas sm:rounded-lg sm:ring-1 sm:ring-line" />
      ) : null}
      {file && kind === "image" ? (
        <img className="mx-auto max-h-[70vh] w-auto sm:rounded-lg" src={file.fileUrl} alt={file.title} />
      ) : null}
      {file && kind === "none" ? (
        <div className="flex h-[50vh] flex-col items-center justify-center p-6 text-center">
          <FileText className="h-10 w-10 text-brand-300" aria-hidden="true" />
          <p className="mt-3 font-medium text-ink">No preview for this file</p>
          <p className="mt-1 max-w-sm text-sm text-muted">It can still be opened in a new tab.</p>
          <Button className="mt-4" onClick={() => onOpen(file)}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Open file
          </Button>
        </div>
      ) : null}
    </Modal>
  );
}

export function EditFileModal({ file, onClose, onSave }) {
  const [title, setTitle] = useState("");
  const [fileType, setFileType] = useState("notes");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Reset the form when a different file is opened.
  const [formFile, setFormFile] = useState(null);
  if (file && file !== formFile) {
    setFormFile(file);
    setTitle(file.title);
    setFileType(file.fileType);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    try {
      setIsSaving(true);
      await onSave(file, { title: title.trim(), fileType });
    } catch (saveError) {
      console.error("Failed to update file", saveError);
      setError(saveError.response?.data?.message ?? "Could not update file.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title="Edit file"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-file-form" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <form id="edit-file-form" className="space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert>{error}</Alert> : null}
        <Field label="Title" htmlFor="edit-title">
          <input id="edit-title" className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Category" htmlFor="edit-file-type">
          <select id="edit-file-type" className={selectClass} value={fileType} onChange={(event) => setFileType(event.target.value)}>
            {Object.entries(fileTypeMeta).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </form>
    </Modal>
  );
}

export function ReportFileModal({ file, onClose, onSubmit }) {
  const [reason, setReason] = useState(reportReasons[0]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset the form when a different file is opened.
  const [formFile, setFormFile] = useState(null);
  if (file && file !== formFile) {
    setFormFile(file);
    setReason(reportReasons[0]);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      setIsSubmitting(true);
      await onSubmit(file, reason);
    } catch (reportError) {
      console.error("Failed to report file", reportError);
      setError(reportError.response?.data?.message ?? "Could not report file.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title="Report file"
      description={file?.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form="report-file-form" disabled={isSubmitting}>
            {isSubmitting ? "Reporting…" : "Submit report"}
          </Button>
        </>
      }
    >
      <form id="report-file-form" onSubmit={handleSubmit}>
        {error ? <Alert className="mb-4">{error}</Alert> : null}
        <fieldset>
          <legend className="mb-2 text-sm text-muted">What is wrong with this file?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {reportReasons.map((option) => (
              <label
                key={option}
                className={cx(
                  "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                  reason === option ? "border-brand-500 bg-brand-50 text-brand-800" : "border-line hover:bg-surface",
                )}
              >
                <input
                  className="accent-brand-700"
                  type="radio"
                  name="reason"
                  value={option}
                  checked={reason === option}
                  onChange={(event) => setReason(event.target.value)}
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
